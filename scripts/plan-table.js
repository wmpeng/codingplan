(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlanTable = api;
})(globalThis, function (root) {
  'use strict';
  const UI = root.CodingPlanUI || require('./ui-core.js'),
    esc = UI.escapeHtml;
  const Filters = root.CodingPlanFilters || require('./filter-state.js');
  const Directory = root.PlanDirectory || require('./plan-directory.js');
  const Numbers = root.NumberDisplay || require('./number-display.js');
  const EntityData = root.EntityData || require('./entity-data.js');
  const Value = root.ComparisonValue || require('./comparison-value.js');
  const Notices = root.ChangeNotices || require('./change-notices.js');
  const Platforms = root.PlatformCatalog || require('./platform-catalog.js');
  const money = (plan, field) => {
    const value = Directory.priceValue(plan, field);
    return Numbers.monthlyFee(value, plan.currency || '¥', '未知');
  };
  const requests = (plan, field) => {
    const value = plan.requestQuota?.[field];
    if (value === 'unlimited') return '无限制';
    if (Numbers.finite(value) === null) return '未知';
    return (field === 'monthly' ? Numbers.tokens : Numbers.count)(value);
  };
  function chips(values) {
    const items = values || [],
      tag = (value) => `<span class="tool-tag">${esc(value)}</span>`;
    return (
      items.slice(0, 4).map(tag).join('') +
      (items.length > 4
        ? `<details class="plan-cell-more"><summary>另 ${items.length - 4} 项</summary>${items.slice(4).map(tag).join('')}</details>`
        : '')
    );
  }
  const quotaId = (plan) => `plan-quota-${encodeURIComponent(plan.slug)}`;
  function rowsHtml(selection, context, options = {}) {
    const expandedQuotas = options.expandedQuotas || new Set();
    const expandedPlanNotes = options.expandedPlanNotes || new Set();
    const quotaContent = options.quotaContent || (() => '');
    return selection.rows
      .map((plan) => {
        const platform = context.platformBySlug.get(plan.platformSlug);
        const platformLinks = Platforms.buildPlatformTableLinksHtml(
          plan.platformSlug,
          plan.platformName,
          platform?.action,
          'plan-platform-link'
        );
        if (plan.noSubscription) {
          return `<tr data-plan-platform-only="${esc(plan.platformSlug)}"><td class="table-pin-cell" data-plan-col="platform"><div class="table-pin-identity">${platformLinks}</div></td><td class="plan-no-subscription" colspan="${options.showAllColumns ? 14 : 7}"><div class="plan-no-subscription-content"><span>暂无订阅套餐，点击查看按量付费</span><a href="${esc(UI.route('pricing', { platform: plan.platformSlug }))}#pricingDetails">查看价格与额度 →</a></div></td></tr>`;
        }
        const status = plan.planStatus || 'open';
        const url = UI.sanitizeUrl(plan.action, '');
        const models = UI.prioritizeFeaturedModels(plan.supportedModels || [], context.modelGroups);
        const hasQuotaDetail = models.length > 0;
        const label = `${plan.platformName} ${plan.name}`;
        const scope = { type: 'plan', platformSlug: plan.platformSlug, planSlug: plan.slug };
        const notice = (key) =>
          Notices.forField(context.changes, scope, key, { today: options.today });
        const modelNotice = notice('models');
        const modelList = UI.modelTags(
          models.map((model) => model.name),
          { maxRows: 2, ariaLabel: label + ' 支持模型' }
        );
        const title =
          status !== 'delisted' && url
            ? `<a class="plan-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${status === 'open' ? '开通' : '去官网查看'} ${esc(label)}">${esc(plan.name)} ${UI.externalLinkIcon}</a>`
            : `<strong class="plan-title">${esc(plan.name)}</strong>`;
        const valueHtml = Value.summary(
          plan,
          context,
          selection.effectiveState,
          options.usdToCnyRate,
          options.priceBasis
        ).html;
        const quotaValue = esc(Filters.formatMonthlyTokens(plan, selection.effectiveState));
        const quotaControl = hasQuotaDetail
          ? `<button type="button" class="plan-quota-toggle${/\d/.test(quotaValue) ? '' : ' is-unknown-quota'}" data-plan-quota="${esc(plan.slug)}" aria-expanded="${expandedQuotas.has(plan.slug)}" aria-controls="${quotaId(plan)}" aria-label="${esc(label)} 额度明细"><span>${quotaValue}</span></button>`
          : `<span class="plan-quota-unknown">${quotaValue}</span>`;
        const quotaRow = hasQuotaDetail
          ? `<tr class="plan-quota-row" data-plan-quota-row="${esc(plan.slug)}"${expandedQuotas.has(plan.slug) ? '' : ' hidden'}><td colspan="${options.showAllColumns ? 15 : 8}"><section class="plan-quota-panel" id="${quotaId(plan)}" aria-label="${esc(label)} 额度明细">${expandedQuotas.has(plan.slug) ? quotaContent(plan) : ''}</section></td></tr>`
          : '';
        return `<tr data-plan-row="${esc(plan.slug)}" class="${[selection.featured.has(plan.slug) ? 'is-featured' : '', selection.pinned.has(plan.slug) ? 'is-pinned' : ''].filter(Boolean).join(' ')}">
            <td class="table-pin-cell" data-plan-col="platform"><div class="table-pin-identity">${UI.pinButton({ pinned: selection.pinned.has(plan.slug), label: `${selection.pinned.has(plan.slug) ? '取消置顶' : '置顶'} ${label}`, attributes: { 'data-plan-pin': plan.slug } })}${platformLinks}</div></td>
            <td data-plan-col="identity"><div class="plan-identity"><div class="plan-identity-copy"><div class="plan-identity-line">${title}${selection.featured.has(plan.slug) ? '<span class="platform-featured-badge" data-plan-featured-badge>精选</span>' : ''}${notice('general')}</div><div class="plan-meta">${status === 'open' ? '' : `<span class="tool-tag plan-status" data-plan-status="${status}">${esc(UI.statusLabels[status])}</span>`}${EntityData.harnessApiBadge(plan.supportsHarnessApi)}</div></div></div></td>
            <td data-plan-col="rating"><span class="plan-rating" aria-label="${plan.rating > 0 ? esc(plan.rating) + ' 星' : '待评定'}">${plan.rating > 0 ? '★ ' + Number(plan.rating).toFixed(1) : '待评定'}</span></td>
            <td data-plan-col="firstMonthPrice">${esc(money(plan, 'firstMonthPrice'))}${notice('price')}</td>
            ${['monthlyPrice', 'quarterlyPrice', 'yearlyPrice'].map((key) => `<td data-plan-col="${key}" data-plan-extra>${esc(money(plan, key))}</td>`).join('')}
            <td data-plan-col="models">${modelNotice ? `<div class="plan-models-with-notice">${modelList}${modelNotice}</div>` : modelList}</td>
            <td data-plan-col="monthlyToken" class="monthly-token-cell">${quotaControl}${notice('quota')}</td>
            <td data-plan-col="value">${valueHtml}</td>
            ${['fiveHours', 'weekly', 'monthly'].map((key) => `<td data-plan-col="requestQuota.${key}" data-plan-extra>${esc(requests(plan, key))}</td>`).join('')}
            <td data-plan-col="benefits" data-plan-extra>${chips(plan.benefits)}</td><td class="plan-note" data-plan-col="note">${UI.notePreview(plan.note, { expanded: expandedPlanNotes.has(plan.slug), attrName: 'data-plan-note', attrValue: plan.slug })}</td>
          </tr>${quotaRow}`;
      })
      .join('');
  }
  return { rowsHtml };
});
