(function (root, factory) {
  const api = factory(
    root.PlanCard || require('./plan-card.js'),
    root.CodingPlanUI || require('./ui-core.js'),
    root.EntityData || require('./entity-data.js'),
    root.NumberDisplay || require('./number-display.js')
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.OfferResults = api;
})(globalThis, function (Card, UI, E, Numbers) {
  'use strict';
  const esc = UI.escapeHtml,
    url = (value) => UI.sanitizeUrl(value, '#');
  const money = (n) => Numbers.monthlyFee(n, '¥', '未知');
  const budgetLabel = (range) =>
    range?.min != null && range?.max != null
      ? `${money(range.min)}–${money(range.max)}`
      : range?.min != null
        ? `≥ ${money(range.min)}`
        : `≤ ${money(range?.max)}`;
  const unitLabel = Numbers.tokenUnit;
  const tokenAmount = Numbers.tokenAmount;
  function initialOffers(candidates) {
    const platforms = new Set(),
      selected = new Set();
    for (let index = 0; index < candidates.length && selected.size < 4; index++) {
      const slug = candidates[index].platform.slug;
      if (platforms.has(slug)) continue;
      platforms.add(slug);
      selected.add(index);
    }
    for (let index = 0; index < candidates.length && selected.size < 4; index++)
      selected.add(index);
    return candidates.filter((item, index) => selected.has(index));
  }
  function quota(value, unit, withToken = true) {
    if (value === 'unlimited') return '不限量';
    return typeof value === 'number'
      ? `${tokenAmount(value, unit)} ${unitLabel(unit)}${withToken ? ' Token' : ''}`
      : '额度未知';
  }
  function card(item, state, modelGroups = [], context = {}) {
    const models = UI.prioritizeFeaturedModels(item.models, modelGroups);
    const api = item.plan.billingMode === 'payg';
    const priceBasis = item.priceBasis || E.displayPriceBasis();
    const unitPrice = (row) =>
      E.comparisonUnitPrice(row.usage?.unitPriceCnyPerM, item.plan, priceBasis);
    const estimateColumn = api && state.monthlyTokenRange != null;
    const estimates = new Map(
      (item.apiEstimates || []).map((value) => [value.relationSlug, value.cost])
    );
    const estimatedRange = api
      ? Numbers.range(
          (item.apiEstimates || [{ cost: item.cost }]).map((value) => value.cost),
          money,
          (value) => Numbers.monthlyFee(value, '')
        )
      : null;
    const statuses = [item.platform.platformStatus || 'open', item.plan.planStatus || 'open'];
    const statusKey = statuses.includes('delisted')
      ? 'delisted'
      : statuses.includes('restricted')
        ? 'restricted'
        : 'open';
    const status = UI.statusLabels[statusKey],
      canBuy = statusKey === 'open';
    const badges =
      (statusKey === 'open'
        ? ''
        : `<span class="offer-status" data-offer-status="${statusKey}">${status}</span>`) +
      (E.resolveHarnessApi(item.platform, item.plan) === false ? E.harnessApiBadge(false) : '');
    const capabilities = badges ? `<div class="offer-capabilities">${badges}</div>` : '';
    const action = url(item.plan.action || item.platform.action);
    const priceText = estimatedRange ?? '按量计费';
    const estimateLabel = item.costRange?.hasUnknown
      ? '已知费用估算'
      : item.costRange && item.costRange.min !== item.costRange.max
        ? '估算范围'
        : '估算';
    const apiPrice = api ? `<div class="rec-price"><b>${esc(priceText).replace('～', '<wbr>～')}</b>${item.cost == null ? '' : `<span>/ 月</span><small class="offer-price-note">${estimateLabel}</small>`}</div>` : '';
    const details = Card.details(item, models, {
      unit: state.tokenUnit, basis: priceBasis, context: context.entities, rate: context.rate,
      estimates, estimateColumn,
    });
    const { lines, warning } = previewLines(item, models, state, context, unitPrice, estimates);
    const label = (api ? '价格与限制' : '额度与限制') + (models.length > 3 ? ` · 另 ${models.length - 3} 款` : '');
    return Card.card(item, {
      logos: context.logos, rate: context.rate, apiPrice,
      href: canBuy && action !== '#' ? action : '',
    }, lines, { label, details, badges: capabilities + (warning ? `<div class="offer-warning">${esc(warning)}</div>` : '') });
  }

  function previewLines(item, models, state, context, unitPrice, estimates) {
    const api = item.plan.billingMode === 'payg';
    const estimateColumn = api && state.monthlyTokenRange != null;
    const unit = state.tokenUnit;
    const selected = state.modelSlugs || [];
    const preview = selected.length && selected.length <= 3 && context.modelBySlug
      ? selected.map(slug => context.modelBySlug.get(slug)).filter(Boolean)
      : models.slice(0, 3);
    function value(rows) {
      if (!api) return Card.quota(rows, unit);
      const values = rows.map(r => estimateColumn ? estimates.get(r.slug) : unitPrice(r));
      const range = Numbers.range(values, estimateColumn ? money : v => Numbers.tokenPrice(v, unit),
        v => estimateColumn ? Numbers.monthlyFee(v, '') : Numbers.unitPrice(v * Numbers.tokenFactor(unit), ''));
      if (range === null) return '未知';
      return range + (estimateColumn ? '' : '/' + unitLabel(unit)) + (values.some(v => Numbers.finite(v) === null) ? ' / 未知' : '');
    }
    let warning = '';
    const lines = preview.map(model => {
      const matches = item.rows.filter(r => r.modelSlug === model.slug).sort(E.tierOrder);
      if (!matches.length) return Card.line(model.name, '未匹配', '', true);
      const tiers = !api && state.monthlyTokenRange
        ? context.relationsByPlanSlug?.get(item.plan.slug)?.filter(r => r.modelSlug === model.slug).sort(E.tierOrder) || matches
        : matches;
      if (tiers.length > matches.length && preview.length === 1) {
        const times = new Set(matches.map(r => r.timeTier));
        warning = times.size === 1 && matches[0].timeTier && tiers.every(r => r.timeTier && (matches.includes(r) || !times.has(r.timeTier)))
          ? `仅${matches[0].timeTier}时额度达标` : '仅部分档位额度达标';
      }
      const label = r => [r.serviceTier, r.contextTier, r.timeTier].filter(Boolean).join(' / ');
      if (preview.length === 1 && tiers.length > 1 && tiers.length <= 3)
        return tiers.map(r => Card.line(model.name + ' ' + label(r), value([r]), '', !matches.includes(r))).join('');
      const suffix = matches.length === 1 && tiers.length > 1 ? ' ' + label(matches[0]) : '';
      return Card.line(model.name + suffix, value(matches), matches.map(r => label(r) + ' ' + value([r])).join(' · '));
    }).join('');
    return { lines, warning };
  }

  function mount(host, context, config) {
    const preview = {
      entities: context, modelBySlug: context.modelBySlug, relationsByPlanSlug: context.relationsByPlanSlug,
      logos: JSON.parse(document.getElementById('recommendedPlans')?.dataset.logos || '{}'),
      rate: config.usdToCnyRate,
    };
    let lastFilterKey,
      lastPreference,
      showAll = false;
    host.innerHTML = `<div class="section-heading offer-results-heading"><div><div class="offer-results-title"><h2>推荐的方案</h2></div></div></div><div data-offer-content class="recommended-plans"></div>`;
    const render = (meta = {}) => {
      const controller = globalThis.CodingPlanHomeFilters;
      if (!controller) return;
      const state = controller.getState();
      const priceBasis = E.displayPriceBasis();
      const filterKey = JSON.stringify({ ...state, sort: null, priceBasis });
      const priorityKey = JSON.stringify(state.sort);
      const sortOnly = filterKey === lastFilterKey && priorityKey !== lastPreference;
      if (filterKey !== lastFilterKey) showAll = false;
      const scroll = { left: globalThis.scrollX, top: globalThis.scrollY };
      const focused = document.activeElement;
      const result = globalThis.PurchaseGuide.recommend(context, state, config, {
        allMatching: true,
        priceBasis,
      });
      if (filterKey !== lastFilterKey) {
        const counts = globalThis.PurchaseGuide.pickerCounts(context, state, {
          usdToCnyRate: config.usdToCnyRate,
          priceBasis,
        });
        globalThis.CodingPlanFilterControls.updateCounts(
          document.getElementById('homepageUnifiedFiltersMount'), counts, '个方案'
        );
      }
      globalThis.CodingPlanAnalytics?.results(state, result.candidates.length, meta);
      const initialIds = new Set(initialOffers(result.candidates).map((item) => item.id));
      const foldedCount = result.candidates.length - initialIds.size;
      for (const item of [...result.candidates, ...result.alternatives]) {
        item.cautions.push(
          ...(globalThis.PurchaseGuideFlow?.baselineSummary(
            context,
            globalThis.CodingPlanGuideContext || {},
            item,
            config.usdToCnyRate
          ) || [])
        );
      }
      const content = host.querySelector('[data-offer-content]');
      const grid = content.querySelector('.offer-results-grid');
      if (sortOnly && grid && result.candidates.length) {
        // 排序只移动卡片，保留焦点。
        const cards = new Map([...grid.children].map((el) => [el.dataset.offerId, el]));
        for (const item of result.candidates) {
          const el = cards.get(item.id);
          el.querySelector('template').content.querySelector('.offer-reasons ul').innerHTML = [...item.reasons, ...item.cautions]
            .map((text) => `<li>${esc(text)}</li>`)
            .join('');
          grid.append(el);
        }
      } else
        content.innerHTML = result.candidates.length
          ? `<div class="offer-results-grid rec-grid" data-matching-grid>${result.candidates.map((x) => card(x, state, context.modelGroups, preview)).join('')}</div>${result.candidates.some(x => x.plan.billingMode !== 'payg') ? '<div class="rec-note">各模型为参考月额度（Token），共享额度不叠加。</div>' : ''}${foldedCount > 0 ? '<button type="button" class="tool-button offer-expand" data-expand-offers></button>' : ''}`
          : `<div class="tool-empty"><h3>暂无同时符合条件的方案</h3><p>${result.modelConflict ? esc(result.modelConflict) : '下面是按所选排序取舍后的备选，原筛选条件保持不变。'}</p><button type="button" class="tool-button" data-reset-results>恢复默认</button></div>${result.alternatives.length ? `<div class="offer-results-grid rec-grid" data-alternative-grid>${result.alternatives.map((item) => `<section class="offer-alternative"><p class="offer-sacrifice">需要放宽：${esc(item.sacrifices.join('、'))}${item.sacrifices.includes('月价格') ? `（原范围 ${budgetLabel(state.budgetCny)}，此方案 ${money(item.cost)}／${item.plan.billingMode === 'payg' ? '月' : '首月'}）` : ''}${item.sacrifices.includes('月用量') ? `（原目标 ${quota(globalThis.CodingPlanFilters.targetTokens(state), state.tokenUnit)}／月）` : ''}</p>${card(item, item.relaxedState, context.modelGroups, preview)}</section>`).join('')}</div>` : '<p>保留平台范围和使用方式后，暂时也没有可推荐的备选。可以回到筛选区调整这两项。</p>'}`;
      content
        .querySelectorAll('[data-matching-grid] > [data-offer-id]')
        .forEach((el) => (el.hidden = !showAll && !initialIds.has(el.dataset.offerId)));
      const expand = content.querySelector('[data-expand-offers]');
      if (expand) {
        expand.textContent = showAll ? '收起其他方案' : `展开其他 ${foldedCount} 个方案`;
        expand.setAttribute('aria-expanded', String(showAll));
      }
      if (sortOnly) {
        if (host.contains(focused) && focused !== document.activeElement)
          focused.focus({ preventScroll: true });
        globalThis.scrollTo({ ...scroll, behavior: 'instant' });
      }
      lastFilterKey = filterKey;
      lastPreference = priorityKey;
    };
    host.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.matches('.rec-more')) {
        const card = b.closest('[data-offer-id]');
        Card.showDetails(b, card.querySelector('template').innerHTML);
      }
      if (b.hasAttribute('data-reset-results')) globalThis.CodingPlanHomeFilters.reset();
    });
    host.addEventListener('click', (e) => {
      const expand = e.target.closest('[data-expand-offers]');
      if (expand) {
        showAll = !showAll;
        render();
        host.querySelector('[data-expand-offers]')?.focus({ preventScroll: true });
        return;
      }
    });
    globalThis.addEventListener('codingplan:filters-changed', (e) => {
      if (!e.detail.full) render(e.detail);
    });
    render();
  }
  return { card, quota, mount, initialOffers };
});
