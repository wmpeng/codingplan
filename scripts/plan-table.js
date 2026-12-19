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
  function modelColumns(selection, context) {
    const slugs = selection.effectiveState.modelSlugs;
    if (!slugs?.length || slugs.length > 3) return [];
    return slugs.map((slug) => {
      const values = new Map();
      let max = 0;
      for (const plan of selection.visible) {
        if (!plan.supportedModels.some((model) => model.slug === slug)) continue;
        const rows = plan.monthlyTokenOptions.filter((row) => row.modelSlug === slug);
        const amount = Math.max(0, ...rows.map((row) => row.value).filter(Number.isFinite));
        max = Math.max(max, amount);
        const text = Filters.formatMonthlyTokens(plan, {
          ...selection.effectiveState,
          modelSlugs: [slug],
        });
        values.set(plan.slug, { text, amount });
      }
      return { slug, name: context.modelBySlug.get(slug)?.name || slug, values, max };
    });
  }
  function columnCount(columns, extra) {
    return (extra ? 15 : 8) + (columns.length ? columns.length - 2 : 0);
  }
  function rowsHtml(...args) {
    return renderRows(...args).join('');
  }
  function renderRows(selection, context, options = {}) {
    const today = options.today ?? Notices.day();
    const columns = options.columns || [];
    const span = columnCount(columns, options.showAllColumns);
    const expandedQuotas = options.expandedQuotas || new Set();
    const expandedPlanNotes = options.expandedPlanNotes || new Set();
    const quotaContent = options.quotaContent || (() => '');
    const seenPlatforms = new Set();
    return selection.rows
      .map((plan) => {
        const platform = context.platformBySlug.get(plan.platformSlug);
        let platformLinks = Platforms.buildPlatformTableLinksHtml(
          plan.platformSlug,
          plan.platformName,
          platform?.action,
          'plan-platform-link'
        );
        if (plan.noSubscription) {
          return `<tr data-plan-platform-only="${esc(plan.platformSlug)}"><td class="table-pin-cell" data-plan-col="platform"><div class="table-pin-identity">${platformLinks}</div></td><td class="plan-no-subscription" colspan="${span - 1}"><div class="plan-no-subscription-content"><span>暂无订阅套餐，点击查看按量付费</span><a href="${esc(UI.route('pricing', { platform: plan.platformSlug }))}#pricingDetails">查看价格与额度 →</a></div></td></tr>`;
        }
        if (!seenPlatforms.has(plan.platformSlug)) {
          seenPlatforms.add(plan.platformSlug);
          const compare = options.platformCompareLink?.(plan.platformSlug);
          if (compare) platformLinks = `<div>${platformLinks}${compare}</div>`;
        }
        const status = plan.planStatus || 'open';
        const url = UI.sanitizeUrl(plan.action, '');
        const { models, highlightCount } = Directory.orderedModels(
          plan.supportedModels || [],
          context,
          selection.effectiveState
        );
        const hasQuotaDetail = models.length > 0;
        const label = `${plan.platformName} ${plan.name}`;
        const scope = { type: 'plan', platformSlug: plan.platformSlug, planSlug: plan.slug };
        const records = Notices.select(context.changes, scope, today);
        const notice = (key) =>
          Notices.forField(context.changes, scope, key, { today, records });
        const modelNotice = !columns.length && notice('models');
        const titleNotice = columns.length
          ? Notices.info(
              records.filter(
                (record) => Notices.field(record) !== 'price'
              ),
              'change-info-plan-' + plan.slug + '-summary',
              { today }
            )
          : notice('general');
        const modelList =
          !columns.length &&
          UI.modelTags(
            models.map((model) => model.name),
            { maxRows: 2, highlightCount, ariaLabel: label + ' 支持模型' }
          );
        const title =
          status !== 'delisted' && url
            ? `<a class="plan-title" href="${esc(url)}" target="_blank" aria-label="${status === 'open' ? '开通' : '去官网查看'} ${esc(label)}">${esc(plan.name)} ${UI.externalLinkIcon}</a>`
            : `<strong class="plan-title">${esc(plan.name)}</strong>`;
        const valueHtml = Value.summary(
          plan,
          context,
          selection.effectiveState,
          options.usdToCnyRate,
          options.priceBasis
        ).html;
        function quotaControl(text, name = '', bar = '') {
          if (!hasQuotaDetail) return `<span class="plan-quota-unknown">${esc(text)}</span>`;
          const detail = name ? `${name} 月 Token 参考 ${text} ` : '';
          return `<button type="button" class="plan-quota-toggle${/\d/.test(text) ? '' : ' is-unknown-quota'}" data-plan-quota="${esc(plan.slug)}" aria-expanded="${expandedQuotas.has(plan.slug)}" aria-controls="${quotaId(plan)}" aria-label="${esc(label)} ${esc(detail)}额度明细"><span>${esc(text)}${bar}</span></button>`;
        }
        const modelCells = columns.length
          ? columns
              .map(({ name, values, max }, index) => {
                const value = values.get(plan.slug);
                const bar =
                  value && max && /\d/.test(value.text)
                    ? `<i class="plan-token-bar" style="--fill:${(100 * value.amount) / max}%"></i>`
                    : '';
                const cell = value
                  ? quotaControl(value.text, name, bar)
                  : '<span class="plan-quota-unknown">未收录</span>';
                return `<td data-plan-col="modelToken" data-model-index="${index}">${cell}</td>`;
              })
              .join('')
          : `<td data-plan-col="models">${modelNotice ? `<div class="plan-models-with-notice">${modelList}${modelNotice}</div>` : modelList}</td>
            <td data-plan-col="monthlyToken" class="monthly-token-cell">${quotaControl(Filters.formatMonthlyTokens(plan, selection.effectiveState))}${notice('quota')}</td>`;
        const quotaRow = hasQuotaDetail
          ? `<tr class="plan-quota-row" data-plan-quota-row="${esc(plan.slug)}"${expandedQuotas.has(plan.slug) ? '' : ' hidden'}><td colspan="${span}"><section class="plan-quota-panel" id="${quotaId(plan)}" aria-label="${esc(label)} 额度明细">${expandedQuotas.has(plan.slug) ? quotaContent(plan) : ''}</section></td></tr>`
          : '';
        return [`<tr data-plan-row="${esc(plan.slug)}" class="${[selection.featured.has(plan.slug) ? 'is-featured' : '', selection.pinned.has(plan.slug) ? 'is-pinned' : ''].filter(Boolean).join(' ')}">
            <td class="table-pin-cell" data-plan-col="platform"><div class="table-pin-identity">${UI.pinButton({ pinned: selection.pinned.has(plan.slug), label: `${selection.pinned.has(plan.slug) ? '取消置顶' : '置顶'} ${label}`, attributes: { 'data-plan-pin': plan.slug } })}${platformLinks}</div></td>
            <td data-plan-col="identity"><div class="plan-identity"><div class="plan-identity-copy"><div class="plan-identity-line">${title}${selection.featured.has(plan.slug) ? '<span class="platform-featured-badge" data-plan-featured-badge>精选</span>' : ''}${titleNotice}</div><div class="plan-meta">${status === 'open' ? '' : `<span class="tool-tag plan-status" data-plan-status="${status}">${esc(UI.statusLabels[status])}</span>`}${EntityData.harnessApiBadge(plan.supportsHarnessApi)}</div></div></div></td>
            <td data-plan-col="rating"><span class="plan-rating" aria-label="${plan.rating > 0 ? esc(plan.rating) + ' 星' : '待评定'}">${plan.rating > 0 ? '★ ' + Number(plan.rating).toFixed(1) : '待评定'}</span></td>
            <td data-plan-col="firstMonthPrice">${esc(money(plan, 'firstMonthPrice'))}${notice('price')}</td>
            ${['monthlyPrice', 'quarterlyPrice', 'yearlyPrice'].map((key) => `<td data-plan-col="${key}" data-plan-extra>${esc(money(plan, key))}</td>`).join('')}
            ${modelCells}
            <td data-plan-col="value">${valueHtml}</td>
            ${['fiveHours', 'weekly', 'monthly'].map((key) => `<td data-plan-col="requestQuota.${key}" data-plan-extra>${esc(requests(plan, key))}</td>`).join('')}
            <td data-plan-col="benefits" data-plan-extra>${chips(plan.benefits)}</td><td class="plan-note" data-plan-col="note">${UI.notePreview(plan.note, { expanded: expandedPlanNotes.has(plan.slug), attrName: 'data-plan-note', attrValue: plan.slug })}</td>
          </tr>`, quotaRow].filter(Boolean);
      })
      .flat();
  }
  return { rowsHtml, renderRows, modelColumns, columnCount };
});
