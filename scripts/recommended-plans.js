(function (root, factory) {
  const api = factory(
    root.CodingPlanUI || require('./ui-core.js'),
    root.EntityData || require('./entity-data.js'),
    root.CodingPlanFilters || require('./filter-state.js'),
    root.ModelComparisonCore || require('./model-comparison-core.js'),
    root.NumberDisplay || require('./number-display.js')
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RecommendedPlans = api;
})(globalThis, function (UI, E, Filters, Comparison, Numbers) {
  'use strict';
  const esc = UI.escapeHtml;
  const bands = [[0, 15], [39, 70], [110, 200], [500, 700]];

  function rankModels(context, plan, featured, basis) {
    const relations = context.relationsByPlanSlug.get(plan.slug);
    const points = relations.map((row) => ({
      ...row,
      unitPriceCnyPerM: E.comparisonUnitPrice(row.usage?.unitPriceCnyPerM, plan, basis),
    }));
    const models = new Map();
    for (const row of Comparison.preferredServiceRows(points)) {
      const slug = row.modelSlug;
      if (!models.has(slug)) {
        models.set(slug, {
          model: context.modelBySlug.get(slug),
          featured: featured.has(slug),
          rows: [],
          max: -1,
        });
      }
      const item = models.get(slug);
      item.rows.push(row);
      const amount = row.usage?.monthlyTokenInM;
      if (amount === 'unlimited') item.max = Infinity;
      else if (Number.isFinite(amount)) item.max = Math.max(item.max, amount);
    }
    return [...models.values()].sort((a, b) => b.featured - a.featured || b.max - a.max);
  }

  function select(context, rate, basis = 'firstMonth') {
    const featured = new Set(UI.modelPresetSlugs(context.modelGroups, 'featured', context.models));
    const groups = bands.map(() => new Map());
    for (const plan of context.plans) {
      const platform = context.platformBySlug.get(plan.platformSlug);
      if (plan.billingMode !== 'subscription' || !plan.featured ||
          plan.planStatus !== 'open' || platform?.platformStatus !== 'open') continue;
      const cost = Filters.subscriptionCost(plan, rate, basis);
      if (cost === null) continue;
      const group = groups[bands.findIndex(([low, high]) => low <= cost && cost <= high)];
      if (!group || group.get(platform.slug)?.cost <= cost) continue;
      const rows = context.relationsByPlanSlug.get(plan.slug) || [];
      if (!rows.some((r) => featured.has(r.modelSlug))) continue;
      group.set(platform.slug, { platform, plan, cost, rows });
    }
    return groups.map((group, index) => ({
      bounds: bands[index],
      items: context.featuredPlatformSlugs.map((slug) => group.get(slug)).filter(Boolean)
        .slice(0, 4).map((item) => ({
          ...item,
          models: rankModels(context, item.plan, featured, basis),
        })),
    })).filter((group) => group.items.length);
  }

  function quota(rows, unit) {
    const values = rows.map((r) => r.usage?.monthlyTokenInM);
    const range = Numbers.range(values, (v) => Numbers.tokenAmount(v, unit));
    const parts = range === null ? [] : [range + Numbers.tokenUnit(unit)];
    if (values.includes('unlimited')) parts.push('不限量');
    if (values.some((v) => v !== 'unlimited' && !Number.isFinite(v))) parts.push('未知');
    return parts.join(' / ');
  }

  function heading({ platform, plan, cost }, { rate, logos, basis }) {
    const logo = logos[platform.slug];
    const name = platform.name.replace('字节·方舟 ', '方舟 ').replace(/ Plan$/, '');
    const regular = Filters.subscriptionCost(plan, rate, 'monthly');
    const extra = basis === 'firstMonth' && regular !== cost
      ? '常规 ' + Numbers.monthlyFee(regular, '¥', '未知') + '/月'
      : plan.currency === '$' ? Numbers.monthlyFee(E.subscriptionPrice(plan, basis), '$') : '';
    return `<div class="rec-brand">${logo ? `<img alt="" width="23" height="23" src="${esc(logo)}">` : ''}<strong>${esc(name)} ${esc(plan.name)}</strong></div>
      <div class="rec-price"><b>${esc(Numbers.monthlyFee(cost))}</b><span>/ ${basis === 'monthly' ? '月' : '首月'}</span>${extra ? `<small>${esc(extra)}</small>` : ''}</div>`;
  }

  function action({ platform, plan }) {
    return `<a class="rec-buy" target="_blank" rel="noopener" href="${esc(UI.sanitizeUrl(plan.action))}" data-track-plan="${esc(plan.slug)}" data-track-platform="${esc(platform.slug)}" aria-label="前往开通 ${esc(platform.name)} ${esc(plan.name)}">前往开通${UI.externalLinkIcon}</a>`;
  }

  function card(item, options) {
    const lines = item.models.slice(0, 3).map(({ model, rows }) => {
      const services = new Set(rows.map((r) => r.serviceTier).filter(Boolean));
      const label = [model.name, ...services].join(' ');
      const title = rows.map((r) =>
        E.billingPresentation(model, r).relationLabel + ' ' + quota([r], options.unit)
      ).join(' · ');
      return `<div class="rec-line" title="${esc(title)}"><span>${esc(label)}</span><b>${esc(quota(rows, options.unit))}</b></div>`;
    }).join('');
    return `<article class="rec-card" data-plan-slug="${esc(item.plan.slug)}">
      <div>${heading(item, options)}</div><div class="rec-models">${lines}</div>
      <div class="rec-foot"><button type="button" class="rec-more" aria-haspopup="dialog">额度与限制 <span aria-hidden="true">›</span></button>${action(item)}</div>
    </article>`;
  }

  function render(groups, options) {
    if (!groups.length) return '';
    const body = groups.map(({ bounds: [low, high], items }) =>
      `<section class="rec-band${items.length === 1 ? ' rec-solo' : ''}">
        <h3>${low ? '¥' + low + '–' + high : '¥' + high + ' 以内'}</h3>
        <div class="rec-grid">${items.map((item) => card(item, options)).join('')}</div>
      </section>`
    ).join('');
    return `<div class="section-heading"><h2>推荐套餐</h2><a href="/plans/">全部套餐 →</a></div>
      ${body}<div class="rec-note">各模型为参考月额度（Token），共享额度不叠加。</div>`;
  }

  function showDetails(item, options, trigger) {
    const listed = item.models.filter((m, i) => m.featured || i < 3);
    const rows = listed.map(({ model }) => item.rows.filter((r) => r.modelSlug === model.slug)
      .map((r) => {
        const { modelName, tierLabel } = E.billingPresentation(model, r);
        return `<div class="rec-line"><span>${esc(modelName)} <small>${esc(tierLabel)}</small></span><b>${esc(quota([r], options.unit))}</b></div>`;
      }).join('')).join('');
    const overlay = document.createElement('div');
    overlay.className = 'recommended-plans rec-overlay';
    overlay.innerHTML = `<article role="dialog" aria-modal="true" aria-label="套餐额度与限制">
      <button type="button" class="ui-icon-button" aria-label="关闭">${UI.closeIcon}</button>
      ${heading(item, options)}
      <h4>${listed.every((m) => m.featured) ? '精选模型' : '模型'} · 参考月额度（Token，不叠加）</h4>
      ${rows}<p>${esc(item.plan.note)}</p>
      <div class="rec-foot"><a href="/platforms/${esc(item.platform.slug)}/">平台介绍 →</a>${action(item)}</div>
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

  function mount(host, context, config) {
    const logos = JSON.parse(host.dataset.logos);
    const nav = document.querySelector('a[href="#recommendedPlans"]');
    function update() {
      const options = {
        rate: config.usdToCnyRate, logos,
        basis: E.displayPriceBasis(), unit: CodingPlanDisplaySettings.getTokenUnit(),
      };
      const groups = select(context, options.rate, options.basis);
      host.innerHTML = render(groups, options);
      host.hidden = nav.hidden = !groups.length;
      const items = groups.flatMap((group) => group.items);
      host.querySelectorAll('.rec-more').forEach((button, i) => {
        button.onclick = () => showDetails(items[i], options, button);
      });
    }
    update();
    window.addEventListener('codingplan:price-basis-changed', update);
    window.addEventListener('codingplan:token-unit-changed', update);
  }
  return { select, render, mount };
});
