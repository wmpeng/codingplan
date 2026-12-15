(function (root, factory) {
  const api = factory(
    root.FeaturedCatalog ||
      (typeof require === 'function' ? require('./featured-catalog.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ModelDirectory = api;
})(globalThis, function (Catalog) {
  'use strict';
  const EntityData = globalThis.EntityData || require('./entity-data.js');
  const UI = globalThis.CodingPlanUI || require('./ui-core.js');
  const Scores = globalThis.BenchmarkScores || require('./benchmark-scores.js');
  const Comparison = globalThis.ModelComparisonCore || require('./model-comparison-core.js');
  const Help = globalThis.CodingPlanHelp || require('./ui-help.js');
  const esc = UI.escapeHtml;
  const pinKey = 'codingplanPinnedModels';
  const sortKeys = ['default', 'name', ...Scores.keys, 'tokenConsumptionRate', 'platformCount'];
  const defaultDirection = (key) =>
    ['default', 'name', 'tokenConsumptionRate'].includes(key) ? 'asc' : 'desc';
  function cycleSort(state, key) {
    const first = defaultDirection(key);
    if (state.key !== key) return { key, direction: first };
    return state.direction === first
      ? { key, direction: first === 'asc' ? 'desc' : 'asc' }
      : { key: 'default', direction: 'asc' };
  }
  const { sanitizePins, readPins, writePins } = UI.pinStore(pinKey);
  // 系列图标只用于辨识模型，不参与厂商、平台或销售渠道判断。
  const seriesIcons = new Map(
    Object.entries({
      claude: 'claude-color',
      gemini: 'gemini-color',
      gpt: 'openai',
      glm: 'zai',
      kimi: 'kimi-color',
      deepseek: 'deepseek-color',
      minimax: 'minimax-color',
      qwen: 'qwen-color',
      doubao: 'doubao-color',
      hy: 'hunyuan-color',
      step: 'stepfun-color',
      sensenova: 'sensenova-color',
      grok: 'grok',
      ling: 'ling-color',
      nemotron: 'nvidia-color',
      ernie: 'wenxin-color',
      longcat: 'longcat-color',
      spark: 'spark-color',
      mistral: 'mistral-color',
      gemma: 'gemma-color',
      mimo: 'xiaomimimo',
    })
  );
  const seriesKey = (model) => model.slug.split('-')[0].replace(/\d+$/, '').toLowerCase();
  function seriesIcon(model) {
    const icon = seriesIcons.get(seriesKey(model));
    return icon
      ? `<img class="model-series-icon" src="/assets/model-series/${icon}.svg" width="32" height="32" loading="lazy" alt="">`
      : `<span class="model-series-icon" aria-hidden="true">${esc(model.name.slice(0, 2).toUpperCase())}</span>`;
  }
  function consumptionRate(model) {
    const rate = model.tokenConsumptionRate;
    return Number.isFinite(rate) && rate >= 0 ? rate : null;
  }
  function tokenConsumptionHtml(model, location) {
    const rate = consumptionRate(model);
    const text = Comparison.formatTokenConsumptionRate(rate);
    const state = Comparison.tokenConsumptionState(rate);
    const help = Help.html(
      `model-token-${location}-${model.slug}`,
      `${model.name} Token 消耗 ${text}，查看说明`,
      '与本站有效样本的平均值相比，每个任务的输出 Token 消耗量，包含思考与答案。负值表示消耗较少，正值表示较多，0% 表示持平，— 表示暂无数据。消耗多少不能单独说明完成质量或实际费用。',
      { buttonText: text, buttonClass: 'model-token-value' }
    );
    const label = location === 'card' || location === 'detail' ? '<span>Token 消耗</span>' : '';
    return `<div class="model-token" data-consumption="${state}">${label}${help}</div>`;
  }
  function cardHtml(model, context, { featured, pinned, sort, showPin = true } = {}) {
    const counts = Catalog.modelChannelCounts(model, context);
    const pin = !showPin ? '' : UI.pinButton({
      pinned,
      label: `${pinned ? '取消置顶' : '置顶'} ${model.name}`,
      attributes: { 'data-model-pin': model.slug },
    });
    const keys = Scores.keys.includes(sort)
      ? [sort, ...Scores.keys.filter((key) => key !== sort)]
      : Scores.keys;
    const scores = keys.some((key) => Scores.value(model.scores?.[key]) !== null)
      ? `<div class="model-scores">${keys.map((key) => Scores.cardHtml(model, key, context.benchmarks?.[key])).join('')}</div>`
      : '<p class="model-no-scores">暂无评分</p>';
    const channels = [
      [counts.total, '平台'],
      [counts.planCount, '套餐'],
      [counts.apiCount, '按量方案'],
    ]
      .filter(([count]) => count)
      .map(([count, label]) => `<span><b>${count}</b> ${label}</span>`)
      .join(' ');
    return `<article class="model-card${featured ? ' is-featured' : ''}${pinned ? ' is-pinned' : ''}" data-model-slug="${esc(model.slug)}">
      <header class="model-card-header">
        ${seriesIcon(model)}
        <div><h3><button type="button" data-model-detail aria-haspopup="dialog">${esc(model.name)}</button></h3>
        <p class="model-modality">${esc(Catalog.modalities(model))}</p></div>
        ${pin || featured ? `<div class="model-card-aside">${pin}${featured ? '<span class="model-featured-badge">精选</span>' : ''}</div>` : ''}
      </header>
      ${scores}
      <div class="model-card-footer">
        ${tokenConsumptionHtml(model, 'card')}
        <button class="model-channels" type="button" data-model-detail aria-haspopup="dialog" title="快速查看 ${esc(model.name)}">${channels || '<span>暂无在售平台收录</span>'}${UI.expandIcon}</button>
        ${Catalog.directoryLinks(model, counts, true)}
      </div></article>`;
  }
  function modelGroups(config, context) {
    return config.groups
      .map((g) => {
        const isFlagship = g.id === 'sota-models';
        const desc = isFlagship ? '复杂任务 · 能力优先' : '日常高频 · 性价比优先';
        const helpHtml = Help
          ? Help.html(
              `featured-group-${g.id}-help`,
              `${g.title}说明`,
              isFlagship
                ? '头部级模型指综合能力处于当前第一梯队的主力模型，通常适合复杂架构、多文件重构与高难度推理。'
                : '甜品级模型指综合能力与单位成本更均衡的高性价比模型，通常适合日常高频编码与大吞吐任务。'
            )
          : '';
        return `<section class="featured-model-group"><div class="section-heading"><div class="featured-model-group-title"><h3>${esc(g.title)}</h3><span class="featured-model-group-description">${desc}</span>${helpHtml}</div><span>${g.modelSlugs.length} 个模型</span></div><div class="model-grid">${g.modelSlugs.map((s) => cardHtml(context.modelBySlug.get(s), context, { showPin: false })).join('')}</div></section>`;
      })
      .join('');
  }
  function seriesCatalog(models) {
    const families = new Map();
    for (const model of models) {
      const key = seriesKey(model);
      const namePart = String(model.name || '')
        .trim()
        .split(/[-\s]/)[0];
      const label = namePart.replace(/[\d.]+$/, '') || key;
      const hasDigits = /\d/.test(namePart);
      let family = families.get(key);
      if (!family) {
        family = { key, label, hasDigits, slugs: [] };
        families.set(key, family);
      } else if (family.hasDigits && !hasDigits) {
        family.label = label;
        family.hasDigits = false;
      }
      family.slugs.push(model.slug);
    }
    const bySlug = new Map(),
      options = [];
    let otherCount = 0;
    for (const family of families.values()) {
      const single = family.slugs.length === 1;
      for (const slug of family.slugs) bySlug.set(slug, single ? 'other' : family.key);
      if (single) otherCount++;
      else options.push({ key: family.key, label: family.label, count: family.slugs.length });
    }
    options.sort((a, b) => b.count - a.count);
    if (otherCount) options.push({ key: 'other', label: '其他', count: otherCount });
    return { options, bySlug };
  }
  function matchesQuery(model, query) {
    return (
      !query || UI.searchKey(model.name).includes(query) || UI.searchKey(model.slug).includes(query)
    );
  }
  function matchesMetrics(model, { aa, consumption }) {
    if (aa) {
      const score = Catalog.score(model, 'artificialAnalysis');
      if (score === null || (aa !== 'rated' && score < Number(aa))) return false;
    }
    if (!consumption) return true;
    const rate = consumptionRate(model);
    if (rate === null) return false;
    if (consumption === 'below') return rate < 1;
    if (consumption === 'above') return rate > 1;
    return true;
  }
  function select(models, groups, state = {}, pins = [], platformCounts = new Map(), bySlug) {
    const featured = new Set(UI.modelPresetSlugs(groups, 'featured', models));
    const enabledGroups = groups.filter((group) => group.enabled !== false);
    const group = enabledGroups.find((group) => group.id === state.featuredMode);
    const modeSlugs =
      state.featuredMode === 'all'
        ? featured
        : group
          ? new Set(UI.modelPresetSlugs(groups, group.id, models))
          : null;
    const onSaleOnly = state.onSale === true;
    const pinned = new Set(
      sanitizePins(pins, models).filter(
        (slug) => !onSaleOnly || (platformCounts.get(slug) || 0) > 0
      )
    );
    const query = UI.searchKey(state.query);
    const series = new Set(Array.isArray(state.series) ? state.series : []);
    if (series.size) bySlug ??= seriesCatalog(models).bySlug;
    const eligible = models.filter(
      (model) =>
        (!modeSlugs || modeSlugs.has(model.slug)) &&
        matchesQuery(model, query) &&
        matchesMetrics(model, state) &&
        (!state.imageInput || EntityData.supportsImageInput(model)) &&
        (!state.mainland || model.supportsDomestic === true) &&
        (!onSaleOnly || (platformCounts.get(model.slug) || 0) > 0)
    );
    const seriesCounts = new Map();
    if (bySlug) {
      for (const model of eligible) {
        const key = bySlug.get(model.slug);
        seriesCounts.set(key, (seriesCounts.get(key) || 0) + 1);
      }
    }
    const matched = series.size
      ? eligible.filter((model) => series.has(bySlug.get(model.slug)))
      : eligible;
    const matchedIds = new Set(matched.map((model) => model.slug));
    const order = new Map(models.map((model, index) => [model.slug, index]));
    const featuredOrder = new Map([...featured].map((slug, index) => [slug, index]));
    const defaultSort = !state.sort || state.sort === 'default';
    const rank = (model) =>
      pinned.has(model.slug) ? 0 : defaultSort && featured.has(model.slug) ? 1 : 2;
    const direction = state.direction || defaultDirection(state.sort);
    const multiplier = direction === 'desc' ? -1 : 1;
    const visible = models.filter((model) => pinned.has(model.slug) || matchedIds.has(model.slug));
    const metric =
      state.sort === 'tokenConsumptionRate'
        ? consumptionRate
        : Scores.keys.includes(state.sort)
          ? (model) => Catalog.score(model, state.sort)
          : null;
    const compareModels = (a, b) => {
      const priority = rank(a) - rank(b);
      if (priority) return priority;
      if (state.sort === 'name')
        return (
          a.name.localeCompare(b.name, 'zh-CN') * multiplier ||
          order.get(a.slug) - order.get(b.slug)
        );
      if (metric) {
        const x = metric(a),
          y = metric(b);
        if (x === null || y === null) {
          if (x !== y) return x === null ? 1 : -1;
        } else if (x !== y) return (x - y) * multiplier;
      }
      if (state.sort === 'platformCount') {
        const difference = (platformCounts.get(a.slug) || 0) - (platformCounts.get(b.slug) || 0);
        if (difference) return difference * multiplier;
      }
      if (defaultSort && !pinned.has(a.slug) && featured.has(a.slug))
        return featuredOrder.get(a.slug) - featuredOrder.get(b.slug);
      return order.get(a.slug) - order.get(b.slug);
    };
    return {
      visible: visible.sort(compareModels),
      compareModels,
      featured,
      pinned,
      seriesCounts,
      matchedIds,
      matchedCount: matched.length,
      featuredMode: !!modeSlugs,
      extraPinnedCount: [...pinned].filter((slug) => !matchedIds.has(slug)).length,
    };
  }
  // 从第一款的在售订阅反查同套餐的模型，同一套餐下多个计费档只计一次。
  function commonPlanCounts(model, context) {
    const counts = new Map();
    for (const plan of Catalog.modelOffers(model, context)) {
      if (plan.billingMode === 'payg') continue;
      const relations = context.relationsByPlanSlug.get(plan.slug);
      for (const slug of new Set(relations.map((relation) => relation.modelSlug))) {
        if (slug !== model.slug) counts.set(slug, (counts.get(slug) || 0) + 1);
      }
    }
    return counts;
  }
  function compareChannels(models, context) {
    const columns = models.map((model) => {
      const offers = Catalog.modelOffers(model, context);
      const subscriptions = offers.filter((plan) => plan.billingMode !== 'payg');
      return { model, offers, subscriptions, apiCount: offers.length - subscriptions.length };
    });
    if (!columns.length) return { columns, rows: [], commonCount: 0 };
    // 同一平台的不同套餐可能分别支持不同模型。按套餐身份取交集，不能按平台取交集。
    const common = columns[0].subscriptions.filter(
      (plan) =>
        columns.length > 1 &&
        columns.every((column) => column.subscriptions.some((item) => item.slug === plan.slug))
    );
    const order = new Set([...context.featuredPlatformSlugs, ...context.platformBySlug.keys()]);
    const rows = [];
    for (const slug of order) {
      const cells = columns.map(({ offers }) =>
        offers.filter((plan) => plan.platformSlug === slug)
      );
      const supported = cells.filter((cell) => cell.length).length;
      if (!supported) continue;
      rows.push({
        platform: context.platformBySlug.get(slug),
        cells,
        supported,
        common: common.filter((plan) => plan.platformSlug === slug),
      });
    }
    rows.sort(
      (a, b) => Number(!!b.common.length) - Number(!!a.common.length) || b.supported - a.supported
    );
    return { columns, rows, commonCount: common.length };
  }
  function countLabel(selection) {
    const pins = selection.featuredMode ? selection.extraPinnedCount : selection.pinned.size;
    return (
      `${selection.featuredMode ? '精选' : '符合条件'} ${selection.matchedCount} 个` +
      (pins ? ` · 置顶 ${pins} 个` : '')
    );
  }
  function tableRowsHtml(selection, context) {
    if (!selection.visible.length)
      return '<tr><td colspan="9"><p class="tool-empty">没有匹配模型，试着清空搜索或减少条件。</p></td></tr>';
    return selection.visible
      .map((model) => {
        const pinned = selection.pinned.has(model.slug),
          featured = selection.featured.has(model.slug);
        const pin = UI.pinButton({
          pinned,
          label: `${pinned ? '取消置顶' : '置顶'} ${model.name}`,
          attributes: { 'data-model-pin': model.slug },
        });
        const counts = Catalog.modelChannelCounts(model, context);
        const plansHref = esc(UI.route('plans', { model: model.slug }));
        const pricingHref = esc(UI.route('pricing', { model: model.slug }) + '#pricingDetails');
        const actionsHtml =
          counts.total === 0
            ? '<span class="model-offers-empty">暂无在售方案</span>'
            : counts.subscription === 0
              ? `<a href="${pricingHref}">价格与额度（按量）→</a>`
              : counts.subscription < counts.total
                ? `<a href="${plansHref}">订阅套餐（${counts.subscription}）→</a><a href="${pricingHref}">价格与额度 →</a>`
                : `<a href="${plansHref}">查看套餐 →</a><a href="${pricingHref}">价格与额度 →</a>`;
        return `<tr data-model-slug="${esc(model.slug)}" class="${featured ? 'is-featured' : ''}${pinned ? ' is-pinned' : ''}"><th scope="row" class="table-pin-cell"><div class="model-table-identity table-pin-identity">${pin}<div><button type="button" class="model-table-name" data-model-detail aria-haspopup="dialog">${esc(model.name)}</button>${featured ? '<span class="model-featured-badge">精选</span>' : ''}</div></div></th><td>${esc(Catalog.modalities(model))}</td>${Scores.keys.map((key) => `<td class="model-table-score">${Scores.cardHtml(model, key, context.benchmarks?.[key])}</td>`).join('')}<td class="model-table-token">${tokenConsumptionHtml(model, 'table')}</td><td class="model-table-platforms">${counts.total}</td><td class="model-table-actions">${actionsHtml}</td></tr>`;
      })
      .join('');
  }
  function tableHtml(selection, context) {
    const heading = (key, label, className = '') =>
      `<th scope="col" class="${key === 'name' ? 'table-pin-cell' : className}" aria-sort="none"><button type="button" class="table-sort-button" data-model-sort="${key}" aria-label="${label}排序">${label}</button></th>`;
    return `<div class="tool-table-wrap model-table-wrap" role="region" aria-label="模型对比表，可横向滚动" tabindex="0"><table class="tool-table model-directory-table"><colgroup><col class="model-name-col"><col class="model-modality-col">${Scores.keys.map(() => '<col class="model-score-col">').join('')}<col class="model-token-col"><col class="model-platforms-col"><col class="model-actions-col"></colgroup><thead><tr>${heading('name', '模型')}<th scope="col">输入模态</th>${Scores.keys.map((key) => heading(key, Scores.definitions[key].label, 'model-table-score')).join('')}${heading('tokenConsumptionRate', 'Token 消耗', 'model-table-token')}${heading('platformCount', '收录平台', 'model-table-platforms')}<th scope="col">购买方案</th></tr></thead><tbody>${tableRowsHtml(selection, context)}</tbody></table></div>`;
  }
  return {
    select,
    seriesKey,
    commonPlanCounts,
    seriesCatalog,
    seriesIcon,
    matchesQuery,
    compareChannels,
    cardHtml,
    modelGroups,
    tokenConsumptionHtml,
    countLabel,
    tableHtml,
    tableRowsHtml,
    sortKeys,
    defaultDirection,
    cycleSort,
    sanitizePins,
    readPins,
    writePins,
    pinKey,
  };
});
