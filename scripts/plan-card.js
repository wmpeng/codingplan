(function (root, factory) {
  const api = factory(
    root.CodingPlanUI || require('./ui-core.js'),
    root.EntityData || require('./entity-data.js'),
    root.CodingPlanFilters || require('./filter-state.js'),
    root.NumberDisplay || require('./number-display.js')
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlanCard = api;
})(globalThis, function (UI, E, Filters, Numbers) {
  'use strict';
  const Value = globalThis.ComparisonValue || require('./comparison-value.js');
  const esc = UI.escapeHtml;
  function quota(rows, unit) {
    return Numbers.quotaRange(rows.map(r => r.usage?.monthlyTokenInM), unit, { compact: true });
  }

  function details(item, models, { unit, basis: priceBasis, context, rate, estimateColumn = false, estimates }) {
    const api = item.plan.billingMode === 'payg';
    const period = '首月';
    const { tokenAmount, tokenUnit: unitLabel } = Numbers;
    const modelOrder = new Map(models.map((model, index) => [model.slug, index]));
    const unitPrice = row => E.comparisonUnitPrice(row.usage?.unitPriceCnyPerM, item.plan, priceBasis);
    const points = new Map((context && !api
      ? Value.selected(item.plan, context, {}, rate, priceBasis) : []).map(point => [point.slug, point]));
    const windows = api ? [] : [['fiveHourTokenInM', '5 小时'], ['weeklyTokenInM', '每周']]
      .filter(([key]) => item.rows.some(row => row.usage?.[key] === 'unlimited' || Numbers.finite(row.usage?.[key]) !== null));
    const rows = [...item.rows]
      .sort(
        (a, b) =>
          (modelOrder.get(a.modelSlug) ?? models.length) -
          (modelOrder.get(b.modelSlug) ?? models.length) || E.tierOrder(a, b)
      )
      .map((row) => {
        const model = models.find((m) => m.slug === row.modelSlug),
          tiers = [row.serviceTier, row.contextTier, row.timeTier].filter(Boolean).join(' / ');
        const inlineTimeTier = row.timeTier && !row.serviceTier && !row.contextTier;
        const name = esc(model?.name || row.modelSlug),
          tier = tiers
            ? `<small${inlineTimeTier ? ' class="offer-time-tier"' : ''}>${esc(tiers)}</small>`
            : '';
        const label = inlineTimeTier
          ? `<span class="offer-model-with-time"><span>${name}</span>${tier}</span>`
          : name + tier;
        const price = unitPrice(row);
        const amount = row.usage?.monthlyTokenInM;
        const amountCell =
          api && !estimateColumn
            ? ''
            : `<td>${estimateColumn ? esc(Numbers.monthlyFee(estimates.get(row.slug), '¥', '费用未知')) : typeof amount === 'number' ? esc(tokenAmount(amount, unit)) : esc(Numbers.tokenAmount(amount, unit, '额度未知'))}</td>`;
        const multiple = E.comparisonValueMultiple(points.get(row.slug));
        const extra = windows.map(([key]) => `<td>${esc(tokenAmount(row.usage?.[key], unit))}</td>`).join('');
        const value = api ? '' : `<td>${multiple == null ? '—' : esc(Numbers.amount(multiple)) + '×'}</td>`;
        return `<tr><th scope="row">${label}</th>${extra}${amountCell}<td>${esc(Numbers.tokenPrice(price, unit, '单价未知'))}</td>${value}</tr>`;
      })
      .join('');
    const amountHeading =
      api && !estimateColumn
        ? ''
        : `<th scope="col">${estimateColumn ? '月支出估算' : '月额度 / ' + unitLabel(unit)}</th>`;
    const table = `<div class="offer-model-table-wrap" tabindex="0" role="region" aria-label="${esc(item.platform.name + ' ' + item.plan.name)}${api ? '价格与估算' : '模型额度'}"><table class="offer-model-table${api ? '' : ' subscription'}"><thead><tr><th scope="col">模型 / 档位</th>${windows.map(([, label]) => `<th scope="col">${label} / ${unitLabel(unit)}</th>`).join('')}${amountHeading}<th scope="col">单价 / ${unitLabel(unit)}</th>${api ? '' : '<th scope="col">价值倍数</th>'}</tr></thead><tbody>${rows}</tbody></table></div>`;
    const modelsId = 'offer-model-tags-' + encodeURIComponent(item.plan.slug);
    const modelTags = UI.modelTags(
      models.map((m) => m.name),
      {
        id: modelsId,
        className: 'offer-model-summary platform-models',
        ariaLabel: '匹配模型',
      }
    );
    const range = Numbers.quotaRange(item.rows.map(r => r.usage?.monthlyTokenInM), unit);
    const priceRange = Numbers.range(
      item.rows.map(unitPrice),
      (v) => Numbers.tokenPrice(v, unit),
      (v) => Numbers.unitPrice(v * Numbers.tokenFactor(unit), '')
    );
    const originalPrice =
      !api &&
      !['¥', 'CNY', 'RMB', '￥'].includes(item.plan.currency || '¥') &&
      E.subscriptionPrice(item.plan, 'firstMonth') !== null
        ? `<div class="offer-original-price" title="人民币金额按站内汇率折算，仅供参考。">${esc(Numbers.monthlyFee(E.subscriptionPrice(item.plan, 'firstMonth'), item.plan.currency))} / ${period}</div>`
        : '';
    const quotaMetrics = `<div class="offer-summary-metrics"><span class="offer-summary-quota"><span class="offer-summary-label">月额度 </span><span class="offer-summary-value">${esc(range)}</span></span>${priceRange !== null ? `<span class="offer-summary-price"><span class="offer-summary-label">单价 </span><span class="offer-summary-value">${esc(priceRange)} /${unitLabel(unit)}</span></span>` : ''}</div>`;
    const unknownPrices = item.rows.some(
      (row) => Numbers.finite(row.usage?.unitPriceCnyPerM) === null
    );
    const apiMetrics = `<div class="offer-summary-metrics"><span class="offer-summary-quota"><span class="offer-summary-label">${priceRange !== null && unknownPrices ? '已知单价' : '单价'} </span><span class="offer-summary-value">${priceRange !== null ? `${esc(priceRange)} /${unitLabel(unit)}` : '未知'}</span></span></div>`;
    const fullPrice = `<a class="offer-full-price" href="${esc(UI.route('pricing', { platform: item.platform.slug, plan: item.plan.slug }))}"><span class="offer-full-price-text">完整价格与额度<span aria-hidden="true">→</span></span></a>`;
    const detailNote = api
      ? estimateColumn
        ? '各模型/档位独立估算，费用不相加。'
        : '无固定月额度，按实际用量计费。'
      : '各模型参考额度不相加。价值倍数按对应官方参考单价与当前综合单价计算。';
    const regularPrice =
      !api &&
      typeof item.plan.monthlyPrice === 'number' &&
      item.plan.monthlyPrice !== item.plan.firstMonthPrice
        ? `<div class="offer-price-note">常规月价 ${esc(Numbers.monthlyFee(item.plan.monthlyPrice, item.plan.currency || '¥'))}</div>`
        : '';
    return `<div class="offer-model-details">${modelTags}${api ? apiMetrics : quotaMetrics}${table}
      ${detailNote ? `<p class="comparison-method">${detailNote}</p>` : ''}${fullPrice}</div>
      <div class="offer-reasons"><h4>${item.reasons ? '匹配说明与限制' : '套餐说明与限制'}</h4>${originalPrice}${regularPrice}
      ${item.reasons ? `<ul>${[...item.reasons, ...item.cautions].map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${item.plan.note ? `<p>${UI.formatInlineMarkdown(item.plan.note)}</p>` : ''}</div>`;

  }

  function heading({ platform, plan, cost }, { rate, logos = {}, apiPrice, href }) {
    const logo = logos[platform.slug];
    const name = (platform.name || platform.slug || '').replace('字节·方舟 ', '方舟 ').replace(/ Plan$/, '');
    const identity = esc(name) + ' ' + esc(plan.name);
    const brand = `<div class="rec-brand">${logo ? `<img alt="" width="23" height="23" src="${esc(logo)}">` : ''}<strong>${href ? `<a class="offer-open-link" href="${esc(href)}" data-track-platform="${esc(platform.slug)}" data-track-plan="${esc(plan.slug)}" target="_blank" rel="noopener">${identity}</a>` : identity}</strong></div>`;
    if (apiPrice) return brand + apiPrice;
    const regular = Filters.subscriptionCost(plan, rate, 'monthly');
    const extra = regular != null && regular !== cost
      ? '常规 ' + Numbers.monthlyFee(regular, '¥', '未知') + '/月'
      : plan.currency === '$' ? Numbers.monthlyFee(E.subscriptionPrice(plan, 'firstMonth'), '$') : '';
    return `${brand}
      <div class="rec-price"><b>${esc(Numbers.monthlyFee(cost, '¥', '未知'))}</b>${cost == null ? '' : `<span>/ 首月</span>`}${extra ? `<small>${esc(extra)}</small>` : ''}</div>`;
  }

  function action({ platform, plan }, { href = UI.sanitizeUrl(plan.action, '#') }) {
    if (!href || href === '#') return '';
    return `<a class="rec-buy" target="_blank" rel="noopener" href="${esc(href)}" data-track-plan="${esc(plan.slug)}" data-track-platform="${esc(platform.slug)}" aria-label="前往开通 ${esc(platform.name)} ${esc(plan.name)}">前往开通${UI.externalLinkIcon}</a>`;
  }


  function line(name, value, title = '', muted = false) {
    return `<div class="rec-line${muted ? ' muted' : ''}"${title ? ` title="${esc(title)}"` : ''}><span>${esc(name)}</span><b>${esc(value)}</b></div>`;
  }

  function card(item, options, lines, { label = '额度与限制', badges = '', details = '' } = {}) {
    return `<article class="rec-card" data-card-platform="${esc(item.platform.slug)}" data-plan-slug="${esc(item.plan.slug)}"${details ? ` data-offer-id="${esc(item.id)}"` : ''}>
      <div>${heading(item, options)}</div><div class="rec-models">${lines}</div>${badges}
      <div class="rec-foot"><button type="button" class="rec-more" aria-haspopup="dialog">${esc(label)} <span aria-hidden="true">›</span></button>${action(item, options)}</div>
      ${details ? `<template>${details}</template>` : ''}
    </article>`;
  }

  function showDetails(trigger, body) {
    const card = trigger.closest('.rec-card');
    const overlay = document.createElement('div');
    overlay.className = 'recommended-plans rec-overlay';
    if (card.hasAttribute('data-offer-id')) overlay.classList.add('offer-overlay');
    const guide = globalThis.PlatformPages.getUrl(card.dataset.cardPlatform);
    overlay.innerHTML = `<article role="dialog" aria-modal="true" aria-label="套餐额度与限制">
      <button type="button" class="ui-icon-button" aria-label="关闭">${UI.closeIcon}</button>
      ${card.firstElementChild.innerHTML}
      ${body}
      <div class="rec-foot">${guide ? `<a href="${esc(guide)}">平台介绍 →</a>` : ''}${card.querySelector('.rec-buy')?.outerHTML || ''}</div>
    </article>`;
    document.body.append(overlay);
    const release = CodingPlanDialogs.activate(overlay, { trigger, onClose: close });
    function close() {
      release();
      overlay.remove();
    }
    overlay.querySelector('button').onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
  }

  return { quota, line, card, details, showDetails };
});
