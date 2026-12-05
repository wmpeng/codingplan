(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ComparisonValue = api;
})(globalThis, function (root) {
  'use strict';
  const Entity = root.EntityData || require('./entity-data.js');
  const Numbers = root.NumberDisplay || require('./number-display.js');
  const UI = root.CodingPlanUI || require('./ui-core.js');
  const Help = root.CodingPlanHelp || require('./ui-help.js');
  const cache = new WeakMap();
  const finite = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null);
  function points(context, rate, basis) {
    const key = `${rate}:${basis}`;
    if (cache.get(context)?.key !== key) {
      const rows = Entity.buildComparisonPoints(context, rate, {
        includeUnknown: true,
        priceBasis: basis,
      });
      const byPlan = new Map();
      for (const row of rows) {
        if (!byPlan.has(row.planSlug)) byPlan.set(row.planSlug, []);
        byPlan.get(row.planSlug).push(row);
      }
      cache.set(context, { key, byPlan });
    }
    return cache.get(context).byPlan;
  }
  function selected(plan, context, state, rate, basis) {
    return (points(context, rate, basis).get(plan.slug) || []).filter(
      (row) => !state.modelSlugs?.length || state.modelSlugs.includes(row.modelSlug)
    );
  }
  function summary(plan, context, state, rate, basis) {
    const rows = selected(plan, context, state, rate, basis);
    const multiples = rows.map(Entity.comparisonValueMultiple).filter((n) => n !== null);
    const amounts = rows.map((row) => finite(row.officialMonthlyValue)).filter((n) => n !== null);
    const range = (values, format) => {
      const low = Math.min(...values),
        high = Math.max(...values);
      const lowText = format(low),
        highText = format(high);
      return lowText === highText ? lowText : `${lowText}–${highText}`;
    };
    const main = multiples.length ? `${range(multiples, Numbers.amount)}×` : '—';
    const money = amounts.length
      ? `(${range(amounts, (n) => Numbers.monthlyFee(n, currencySymbol(plan.currency)))})`
      : '';
    const partial = rows.length && (multiples.length < rows.length || amounts.length < rows.length);
    return {
      max: multiples.length ? Math.max(...multiples) : null,
      html:
        !multiples.length && !amounts.length
          ? '—'
          : `<span class="plan-value-range">${UI.escapeHtml(main)}</span>${money ? `<span class="plan-value-amount">${UI.escapeHtml(money)}</span>` : ''}${partial ? '<small class="plan-value-partial">部分</small>' : ''}`,
    };
  }
  function currencySymbol(currency) {
    const normalized = String(currency || '')
      .trim()
      .toUpperCase();
    if (['$', 'USD', 'US$'].includes(normalized)) return '$';
    if (['¥', '￥', 'CNY', 'RMB'].includes(normalized)) return '¥';
    return String(currency || '¥');
  }

  function referenceText(point) {
    const tier = point.officialPricingTier;
    const time = tier?.timeTier === '峰' ? '高峰' : tier?.timeTier === '谷' ? '低谷' : null;
    const label = [
      ...new Set([time || tier?.name, tier?.contextTier, tier?.serviceTier].filter(Boolean)),
    ].join(' · ');
    const pricing = tier?.pricing;
    const price = (value) => Numbers.referencePrice(value, pricing?.currency);
    const cache = pricing?.cacheWritePerM === undefined ? '缓存' : '缓存读取';
    return `${point.modelName || '模型'} · ${label || '官方参考档'}\n输入 ${price(pricing?.inputPerM)} · 输出 ${price(pricing?.outputPerM)} · ${cache} ${price(pricing?.cachePerM)} / 百万 Token${pricing?.cacheWritePerM === undefined ? '' : `\n缓存写入 ${price(pricing.cacheWritePerM)} / 百万 Token`}`;
  }

  function formatOfficialMonthlyValue(point) {
    const value = finite(point.officialMonthlyValue);
    return value === null
      ? null
      : Numbers.monthlyFee(value, currencySymbol(point.originalCurrency));
  }

  function detail(point, idPrefix = 'plan-value') {
    if (!point) return '—';
    const multiple = Entity.comparisonValueMultiple(point),
      amount = formatOfficialMonthlyValue(point);
    if (multiple === null && amount === null) return '—';
    return Help.html(
      `${idPrefix}-${point.slug}`,
      `${point.modelName || '模型'}价值参考档`,
      referenceText(point),
      {
        buttonText: multiple === null ? '—' : `${Numbers.amount(multiple)}×`,
        buttonSuffix: amount === null ? null : `(${amount})`,
        buttonClass: 'value-multiple-button',
      }
    );
  }
  function heading() {
    return `<th scope="col" data-plan-col="value"><button type="button" class="table-sort-button" data-plan-sort="value">月价值</button>${Help.html('plan-value-heading-help', '价值计算说明', '倍数 = 对应官方档位综合参考价 ÷ 当前口径综合单价。括号内金额 = 月 Token 参考额度 × 同一官方档位综合参考价，按套餐币种显示，不代表可兑现余额。总行显示当前模型范围的最小至最大值，按最大倍数排序；部分表示有模型或档位的价值未知。倍数跟随首月或每月价格口径，月价值不变。同一套餐各模型的共享额度不能相加。展开额度明细可查看每个模型的价值及实际官方参考档。')}</th>`;
  }
  return {
    points,
    selected,
    summary,
    detail,
    heading,
    referenceText,
    formatOfficialMonthlyValue,
    currencySymbol,
  };
});
