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
  const Card = globalThis.PlanCard || require('./plan-card.js');
  const { quota } = Card;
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
      const cost = Filters.subscriptionCost(plan, rate);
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

  function card(item, options) {
    const lines = item.models.slice(0, 3).map(({ model, rows }) => {
      const services = new Set(rows.map((r) => r.serviceTier).filter(Boolean));
      const label = [model.name, ...services].join(' ');
      const title = rows.map((r) =>
        E.billingPresentation(model, r).relationLabel + ' ' + quota([r], options.unit)
      ).join(' · ');
      return Card.line(label, quota(rows, options.unit), title);
    }).join('');
    return Card.card(item, options, lines);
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
    const models = listed.map(entry => entry.model);
    const selected = new Set(models.map(model => model.slug));
    const rows = item.rows.filter(row => selected.has(row.modelSlug));
    Card.showDetails(trigger, Card.details({ ...item, rows }, models, options));
  }

  function mount(host, context, config) {
    const logos = JSON.parse(host.dataset.logos);
    const nav = document.querySelector('a[href="#recommendedPlans"]');
    function update() {
      const options = {
        rate: config.usdToCnyRate, logos, context,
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
