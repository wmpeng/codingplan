const test = require('node:test');
const assert = require('node:assert/strict');
const Compare = require('./plan-compare.js');
const EntityData = require('./entity-data.js');

function fixture() {
  const relation = (slug, modelSlug, usage, tier = {}) => ({ slug, modelSlug, usage, ...tier });
  const context = EntityData.buildContext(
    {
      schemaVersion: 1,
      platforms: [{ slug: 'p', name: '平台', supportsDomestic: false, supportsHarnessApi: true }],
    },
    {
      schemaVersion: 3,
      plans: [
        {
          slug: 'a',
          platformSlug: 'p',
          name: '基础 <版>',
          billingMode: 'subscription',
          firstMonthPrice: 0,
          monthlyPrice: 20,
          quarterlyPrice: '不适用',
          yearlyPrice: 200,
          rating: 0,
          planStatus: 'restricted',
          supportsHarnessApi: false,
          action: 'https://example.com/a',
          note: '限制\n• 不可叠加',
          benefits: ['搜索'],
          requestQuota: { fiveHours: 0, weekly: 'unknown', monthly: 'unlimited' },
          planModels: [
            relation('a-standard', 'ordinary', {
              monthlyTokenInM: 100,
              fiveHourTokenInM: 0,
              weeklyTokenInM: 'unlimited',
            }),
            relation(
              'a-peak',
              'featured',
              { monthlyTokenInM: 200, fiveHourTokenInM: 'unknown', weeklyTokenInM: 500 },
              { timeTier: '峰' }
            ),
            relation(
              'a-valley',
              'featured',
              { monthlyTokenInM: 300, fiveHourTokenInM: 50, weeklyTokenInM: null },
              { timeTier: '谷', contextTier: '≤128K', note: '<script>unsafe</script>' }
            ),
            relation('a-fast', 'featured', { monthlyTokenInM: 400 }, { serviceTier: 'Fast' }),
          ],
        },
        {
          slug: 'b',
          platformSlug: 'p',
          name: '进阶',
          billingMode: 'subscription',
          firstMonthPrice: 10,
          monthlyPrice: 30,
          rating: 4,
          planStatus: 'delisted',
          action: 'https://example.com/b',
          planModels: [
            relation('b-only', 'featured', {
              monthlyTokenInM: 'unknown',
              fiveHourTokenInM: 'unlimited',
              weeklyTokenInM: 0,
            }),
            relation('b-other', 'other', { monthlyTokenInM: 1000 }),
          ],
        },
        {
          slug: 'empty',
          platformSlug: 'p',
          name: '待补充',
          billingMode: 'subscription',
          planStatus: 'open',
          planModels: [],
        },
      ],
    },
    {
      schemaVersion: 1,
      models: [
        { slug: 'ordinary', name: '普通模型' },
        { slug: 'other', name: '其他模型' },
        { slug: 'featured', name: '精选模型' },
      ],
    }
  );
  context.modelGroups = [{ id: 'sota-models', modelSlugs: ['featured'] }];
  return { context, plans: EntityData.buildPlanCatalog(context) };
}

const modelOrder = (html) => [...html.matchAll(/data-model="([^"]+)"/g)].map((match) => match[1]);
const cell = (html, plan, field) =>
  html.match(
    new RegExp(`<td[^>]*headers="pc-plan-${plan} pc-field-${field}"[^>]*>([\\s\\S]*?)</td>`)
  )?.[1];

test('清理名单去重、剔除失效值，并保留用户顺序', () => {
  const { plans } = fixture();
  assert.deepEqual(Compare.cleanIds(['b', null, 'missing', 'a', 'b', 1], plans), ['b', 'a']);
  assert.deepEqual(Compare.cleanIds('a,b', plans), []);
});

test('价格保留首月、常规和不适用语义，切换单价口径始终突出首月', () => {
  const { plans, context } = fixture();
  const html = Compare.render(plans.slice(0, 2), context, { priceBasis: 'monthly' });
  assert.equal(cell(html, 'a', 'firstMonthPrice'), '¥0');
  assert.equal(cell(html, 'a', 'monthlyPrice'), '¥20');
  assert.equal(cell(html, 'a', 'quarterlyPrice'), '不适用');
  assert.equal(cell(html, 'b', 'quarterlyPrice'), '未知');
  assert.match(html, /<span class="pc-active-price">首月 <strong>¥0<\/strong>/);
  const first = Compare.render([plans[0]], context);
  assert.match(first, /<span class="pc-active-price">首月 <strong>¥0<\/strong>/);
});

test('Token单位同时转换数值和表头，零、未知、不限量互不混淆', () => {
  const { plans, context } = fixture();
  const html = Compare.render(plans.slice(0, 2), context, { tokenUnit: 'yi' });
  assert.match(html, /Token 单位：亿/);
  assert.match(html, /月 · 亿/);
  assert.match(html, /aria-label="月 2 亿">2<\/span>/);
  assert.match(html, /aria-label="5 小时 0 亿">0<\/span>/);
  assert.match(html, /aria-label="5 小时 未知">未知<\/span>/);
  assert.match(html, /aria-label="周 不限量">不限量<\/span>/);
  const billions = Compare.render([plans[0]], context, { tokenUnit: 'B' });
  assert.match(billions, /aria-label="月 0.1 B">0.1<\/span>/);
  assert.equal(cell(html, 'a', 'request-fiveHours'), '0 次');
  assert.equal(cell(html, 'a', 'request-weekly'), '未知');
  assert.equal(cell(html, 'a', 'request-monthly'), '无限制');
});

test('多档逐行展示，单档跨行、未分档不添加横杠，缺失关系仍为未收录', () => {
  const { plans, context } = fixture();
  const html = Compare.render(plans.slice(0, 2), context);
  assert.match(html, /scope="rowgroup" rowspan="3" id="pc-field-model-featured"/);
  assert.match(
    html,
    /<td rowspan="3" headers="pc-plan-b pc-field-model-featured" data-relation="b-only"/
  );
  assert.match(html, /<span class="pc-metric-tier"><\/span>/);
  assert.match(html, /\[谷\] \[≤128K\]|\[≤128K\] \[谷\]/);
  assert.match(html, /data-relation="a-fast"/);
  assert.equal(cell(html, 'b', 'model-ordinary'), '<span class="pc-unrecorded">未收录</span>');
  assert.doesNotMatch(html, /pc-metric-tier">—|未支持|不支持该模型/);
});

test('精选顺序复用公共配置，其余目录顺序不受列重排影响', () => {
  const { plans, context } = fixture();
  const forward = Compare.render(plans.slice(0, 2), context);
  const reverse = Compare.render([plans[1], plans[0]], context);
  assert.deepEqual(modelOrder(forward), ['featured', 'featured', 'featured', 'ordinary', 'other']);
  assert.deepEqual(modelOrder(reverse), modelOrder(forward));
  assert.match(reverse, /data-detail="a:model:a-valley"/);
  assert.match(reverse, /data-detail="a:plan"/);
});

test('状态、评分与平台能力使用各自公开字段，已下架套餐不开通', () => {
  const { plans, context } = fixture();
  const html = Compare.render(plans.slice(0, 2), context);
  assert.match(cell(html, 'a', 'status'), /data-plan-status="restricted">购买受限/);
  assert.match(cell(html, 'b', 'status'), /data-plan-status="delisted">已下架/);
  assert.match(cell(html, 'a', 'rating'), /待评定/);
  assert.match(cell(html, 'b', 'rating'), /★ 4.0/);
  assert.equal(cell(html, 'a', 'domestic'), '不支持');
  assert.match(cell(html, 'a', 'harness'), /data-harness-api="false"/);
  assert.match(cell(html, 'b', 'harness'), /data-harness-api="true"/);
  assert.match(html, /data-platform-detail="p"/);
  assert.match(html, /href="https:\/\/example.com\/a"/);
  assert.doesNotMatch(html, /href="https:\/\/example.com\/b"/);
});

test('表头与说明有稳定身份，公开文本转义且多行备注保留换行', () => {
  const { plans, context } = fixture();
  const html = Compare.render([plans[0]], context);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const match of html.matchAll(/headers="([^"]+)"/g)) {
    for (const header of match[1].split(' '))
      assert.ok(ids.has(header), `missing header ${header}`);
  }
  assert.match(html, /基础 &lt;版&gt;/);
  assert.match(html, /&lt;script&gt;unsafe&lt;\/script&gt;/);
  assert.match(html, /限制<br>• 不可叠加/);
  assert.match(html, /id="pc-basic"/);
  assert.match(html, /id="pc-models"/);
  assert.match(html, /id="pc-notes"/);
  assert.match(html, /拖动调整套餐顺序/);
  assert.match(html, /data-drag="a"[^>]* disabled/);
});

test('空对比提供添加入口，未收录模型的套餐仍可比较，搜索不改选择名单', () => {
  const { plans, context } = fixture();
  assert.match(Compare.render([], context), /data-add/);
  const empty = Compare.render([plans[2]], context);
  assert.match(empty, /未收录模型额度明细/);
  assert.match(empty, /待补充/);
  const selected = ['a'];
  const choices = Compare.pickerRows(plans, selected, '基础');
  assert.match(choices, /type="checkbox" data-pick="a" value="a" checked/);
  assert.match(choices, /首月 ¥0/);
  assert.doesNotMatch(choices, /data-pick="b"/);
  assert.deepEqual(selected, ['a']);
  assert.match(Compare.pickerRows(plans, selected, '没有'), /没有找到匹配套餐/);
});

test('同模型档位先峰再谷，未注明服务档在具名档前，其他顺序保持来源原序', () => {
  const { plans, context } = fixture();
  const rows = [
    { slug: 'valley', modelSlug: 'featured', timeTier: '谷' },
    { slug: 'peak-economy', modelSlug: 'featured', timeTier: '峰', serviceTier: 'Economy' },
    { slug: 'ordinary', modelSlug: 'ordinary' },
    { slug: 'peak-large', modelSlug: 'featured', timeTier: '峰', contextTier: '>128K' },
    { slug: 'peak-small', modelSlug: 'featured', timeTier: '峰', contextTier: '≤128K' },
    { slug: 'unmarked-economy', modelSlug: 'featured', serviceTier: 'Economy' },
    { slug: 'unmarked', modelSlug: 'featured' },
  ];
  context.relationsByPlanSlug.set('a', rows);
  const html = Compare.render([plans[0]], context);
  const rendered = [...html.matchAll(/data-relation="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(rendered, [
    'peak-large',
    'peak-small',
    'peak-economy',
    'valley',
    'unmarked',
    'unmarked-economy',
    'ordinary',
  ]);
  assert.deepEqual(context.relationsByPlanSlug.get('a'), rows);
  assert.equal(rows[0].slug, 'valley');
});

test('选择弹层显示受限、下架状态，开放购买不重复加标签', () => {
  const { plans } = fixture();
  const choices = Compare.pickerRows(plans, ['b']);
  assert.deepEqual([...choices.matchAll(/data-pick="([^"]+)"/g)].map((m) => m[1]), ['a', 'empty', 'b']);
  assert.deepEqual(plans.map((plan) => plan.slug), ['a', 'b', 'empty']);
  assert.match(choices, /data-plan-status="restricted">购买受限/);
  assert.match(choices, /data-plan-status="delisted">已下架/);
  assert.match(choices, /data-pick="b" value="b" checked/);
  assert.doesNotMatch(choices, /data-plan-status="open"/);
});

test('套餐总览覆盖全部模型的月 Token 范围，未知、部分与无限制沿用套餐表', () => {
  const { plans, context } = fixture();
  const html = Compare.render(plans, context, { tokenUnit: 'yi' });
  assert.match(cell(html, 'a', 'monthlyToken'), />1–4 亿</);
  assert.match(cell(html, 'b', 'monthlyToken'), />10 亿（部分）</);
  assert.match(cell(html, 'empty', 'monthlyToken'), />未收录</);
  assert.match(cell(html, 'a', 'models'), /精选模型[\s\S]*普通模型/);
  assert.equal(cell(html, 'empty', 'models'), '');
  assert.equal(cell(html, 'a', 'value'), '—');
});

test('逐模型价值复用官方报价和同批汇率，首月切换只改变倍数，单位切换不改月价值', () => {
  const context = EntityData.buildContext(
    { schemaVersion: 1, platforms: [{ slug: 'p', name: '平台' }] },
    {
      schemaVersion: 3,
      plans: [{
        slug: 'usd', platformSlug: 'p', name: '美元套餐', billingMode: 'subscription',
        currency: '$', firstMonthPrice: 10, monthlyPrice: 20,
        planModels: [
          { slug: 'known', modelSlug: 'known', usage: { monthlyTokenInM: 10, unitPriceCnyPerM: 14 } },
          { slug: 'unknown', modelSlug: 'unknown', usage: { monthlyTokenInM: 'unknown' } },
        ],
      }],
    },
    {
      schemaVersion: 1,
      models: [{ slug: 'known', name: '已知模型', officialPricing: {
        defaultTierId: 'standard', tiers: [{ id: 'standard', name: '标准', unitPriceCnyPerM: 28,
          pricing: { currency: '¥', inputPerM: 8, outputPerM: 28, cachePerM: 2 } }],
      } }, { slug: 'unknown', name: '未知模型' }],
    }
  );
  const plans = EntityData.buildPlanCatalog(context);
  const options = { usdToCnyRate: 7, tokenUnit: 'M', priceBasis: 'firstMonth' };
  const first = Compare.render(plans, context, options);
  assert.match(cell(first, 'usd', 'value'), /4×[\s\S]*\(\$40\)[\s\S]*部分/);
  assert.match(first, /data-plan-value="known"[\s\S]*?>4×<span[^>]*>\(\$40\)/);
  assert.match(first, /已知模型 · 标准[\s\S]*输入 ¥8/);
  assert.match(first, /data-plan-value="unknown">—<\/span>/);
  const monthly = Compare.render(plans, context, { ...options, priceBasis: 'monthly' });
  assert.match(cell(monthly, 'usd', 'value'), /2×[\s\S]*\(\$40\)/);
  assert.equal(cell(first, 'usd', 'monthlyToken'), cell(monthly, 'usd', 'monthlyToken'));
  const billions = Compare.render(plans, context, { ...options, tokenUnit: 'B' });
  assert.equal(cell(first, 'usd', 'value'), cell(billions, 'usd', 'value'));
  assert.match(cell(billions, 'usd', 'monthlyToken'), /0\.01 B（部分）/);
});

test('精选和价格、额度、模型、一般预告完整接入，预告不串到其他套餐', () => {
  const { plans, context } = fixture();
  plans[0].featured = true;
  plans[1].featured = true;
  context.changes = { changes: [
    ['price', ['price']], ['quota', ['quota']], ['models', ['model_support']],
    ['general', ['price', 'quota']],
  ].map(([slug, types]) => ({
    slug, title: `${slug} <预告>`, officialStatus: 'announced',
    effectiveTime: { type: 'unknown' },
    targets: [{ type: 'plan', platformSlug: 'p', planSlug: 'a', label: '基础套餐' }],
    changes: types.map(type => ({ type, label: '调整', before: '原值', after: '新值' })),
  })) };
  const html = Compare.render(plans.slice(0, 2), context);
  assert.equal([...html.matchAll(/data-plan-featured-badge/g)].length, 1);
  for (const [field, slug] of [['firstMonthPrice', 'price'], ['monthlyToken', 'quota'], ['models', 'models']]) {
    assert.match(cell(html, 'a', field), new RegExp(`data-change-notice="${slug}"`));
    assert.doesNotMatch(cell(html, 'b', field), /data-change-notice/);
  }
  assert.match(html, /data-change-notice="general"/);
  assert.match(html, /&lt;预告&gt;/);
});

test('只看差异默认关闭，按所有套餐的交集去重，保留差异额度、限制和模型选择', () => {
  const { plans, context } = fixture();
  plans[1].benefits = ['搜索', '加速 <测试>'];
  plans[0].benefits = ['搜索', '并发'];
  const pair = plans.slice(0, 2);
  const full = Compare.render(pair, context);
  assert.match(full, /data-differences-only>/);
  assert.doesNotMatch(full, /data-differences-only checked/);
  const options = { differencesOnly: true };
  assert.doesNotMatch(Compare.render([plans[0]], context, options), /data-differences-only/);
  const diff = Compare.render(pair, context, options);
  assert.match(diff, /data-differences-only checked/);
  assert.doesNotMatch(diff, /pc-row-domestic|pc-row-models|pc-row-benefits/);
  assert.match(diff, /pc-row-status/);
  assert.match(cell(diff, 'a', 'model-diff'), /普通模型/);
  assert.doesNotMatch(cell(diff, 'a', 'model-diff'), /精选模型/);
  assert.doesNotMatch(cell(diff, 'a', 'benefit-diff'), /搜索/);
  assert.match(cell(diff, 'b', 'benefit-diff'), /加速 &lt;测试&gt;/);
  assert.deepEqual(modelOrder(diff), ['ordinary', 'other', 'featured', 'featured', 'featured']);
  const selected = Compare.render(pair, context, { ...options, modelSlugs: ['featured'] });
  assert.equal(modelOrder(selected)[0], 'featured');
  const three = Compare.render(plans, context, options);
  assert.match(cell(three, 'a', 'model-diff'), /精选模型/);
  assert.match(cell(three, 'a', 'benefit-diff'), /搜索/);
});

test('相同套餐不因档位次序和内部编号产生差异，未知与零分开，购买限制始终保留', () => {
  const { context } = fixture();
  const source = context.relationsByPlanSlug.get('a');
  const copy = source.map((item) => ({
    ...item, planSlug: 'b', slug: 'copy-' + item.slug, usage: { ...item.usage },
  })).reverse();
  context.relationsByPlanSlug.set('b', copy);
  const [first] = EntityData.buildPlanCatalog(context);
  const left = { ...first, planStatus: 'open' };
  const right = { ...left, slug: 'b', name: '另一档' };
  const render = () => Compare.render([left, right], context, { differencesOnly: true });
  assert.match(render(), /已收录的对比项没有差异/);
  assert.doesNotMatch(render(), /data-jump=/);
  left.planStatus = right.planStatus = 'restricted';
  assert.match(render(), /pc-row-status/);
  copy.find((item) => item.modelSlug === 'ordinary').usage.fiveHourTokenInM = 'unknown';
  assert.deepEqual(modelOrder(render()), ['ordinary']);
  copy.find((item) => item.timeTier === '峰').serviceTier = '特殊';
  assert.equal(modelOrder(render()).filter((slug) => slug === 'featured').length, 3);
});
