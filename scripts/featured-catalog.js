(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FeaturedCatalog = api;
})(globalThis, function () {
  'use strict';
  const UI = globalThis.CodingPlanUI || require('./ui-core.js');
  const Help = globalThis.CodingPlanHelp || require('./ui-help.js');
  const Scores = globalThis.BenchmarkScores || require('./benchmark-scores.js');
  const esc = UI.escapeHtml,
    url = (value) => UI.sanitizeUrl(value, '#');
  function validate(config, context) {
    const errors = [];
    if (!Array.isArray(config.platformSlugs) || !config.platformSlugs.length)
      errors.push('精选平台不能为空');
    const seen = new Set();
    for (const slug of config.platformSlugs || []) {
      if (seen.has(slug)) errors.push('重复平台 ' + slug);
      seen.add(slug);
      if (!context.platformBySlug.has(slug)) errors.push('无效平台 ' + slug);
    }
    const models = new Set();
    const ids = (config.groups || []).map((g) => g.id);
    if (ids.length !== 2 || !ids.includes('high-volume-models') || !ids.includes('sota-models'))
      errors.push('精选模型必须包含 high-volume-models 和 sota-models 两个分组');
    for (const group of config.groups || []) {
      if (![group.title, group.label].every((value) => typeof value === 'string' && value.trim()))
        errors.push('精选分组缺少 title 或 label: ' + group.id);
      if (!group.modelSlugs?.length) errors.push('空模型组 ' + group.id);
      for (const slug of group.modelSlugs || []) {
        if (models.has(slug)) errors.push('模型重复分组 ' + slug);
        models.add(slug);
        if (!context.modelBySlug.has(slug)) errors.push('未知模型 ' + slug);
      }
    }
    if (errors.length) throw new Error(errors.join('；'));
    return config;
  }
  function score(model, key) {
    const value = model.scores?.[key];
    const n = value?.scoreExact ?? value?.score;
    return typeof n === 'number' && Number.isFinite(n) ? n : null;
  }
  function modalities(model) {
    const names = { text: '文本', image: '图片', speech: '音频', video: '视频' };
    if (!model.modalities?.input)
      return model.multimodal === true
        ? '支持多模态 · 具体模态待确认'
        : model.multimodal === false
          ? '文本输入'
          : '输入模态待确认';
    return model.modalities.input.map((x) => names[x] || x).join(' / ') + '输入';
  }
  function modelPlatformCount(model, context) {
    return new Set(
      context.planModels
        .filter((r) => r.modelSlug === model.slug)
        .map((r) => context.planBySlug.get(r.planSlug))
        .filter((p) => {
          const platform = p && context.platformBySlug.get(p.platformSlug);
          return (
            p && p.planStatus !== 'delisted' && platform && platform.platformStatus !== 'delisted'
          );
        })
        .map((p) => p.platformSlug)
    ).size;
  }
  function modelCard(model, context, options = {}) {
    const supported = modelPlatformCount(model, context);
    const title = options.directory
      ? `<header class="model-card-header"><h3>${esc(model.name)}</h3><div class="model-card-aside">${options.featured ? '<span class="model-featured-badge">精选</span>' : ''}${UI.pinButton({ pinned: options.pinned, label: `${options.pinned ? '取消置顶' : '置顶'} ${model.name}`, attributes: { 'data-model-pin': model.slug } })}</div></header>`
      : `<h3>${esc(model.name)}</h3>`;
    return `<article class="model-card${options.featured ? ' is-featured' : ''}${options.pinned ? ' is-pinned' : ''}" data-model-slug="${esc(model.slug)}">${title}<p class="model-modality">${esc(modalities(model))}</p><div class="model-scores">${Scores.keys.map((key) => Scores.cardHtml(model, key, context.benchmarks?.[key])).join('')}</div><a class="model-offers-link" href="${esc(UI.route('plans', { model: model.slug }))}">${supported} 个平台收录 · 查看套餐 →</a><a class="model-price-link" href="${esc(UI.route('pricing', { model: model.slug }))}">比较价格与额度 →</a></article>`;
  }
  function modelGroups(config, context) {
    return config.groups
      .map(
        (g) =>
          `<section class="featured-model-group"><div class="section-heading"><div class="featured-model-group-title"><h3>${esc(g.title)}</h3><span class="featured-model-group-description">${g.id === 'sota-models' ? '复杂任务 · 能力优先' : '日常高频 · 性价比优先'}</span></div><span>${g.modelSlugs.length} 个模型</span></div><div class="model-grid">${g.modelSlugs.map((s) => modelCard(context.modelBySlug.get(s), context)).join('')}</div></section>`
      )
      .join('');
  }
  function points(context, config) {
    return globalThis.EntityData.buildComparisonPoints(context, config.usdToCnyRate, {
      includeUnknown: true,
      priceBasis: globalThis.EntityData.displayPriceBasis(),
    }).map((p) => ({
      ...p,
      available:
        (p.planStatus || 'open') === 'open' &&
        (context.platformBySlug.get(p.platformSlug)?.platformStatus || 'open') === 'open',
    }));
  }
  function presetTableOptions(options = {}) {
    return { limit: 6, modelFilter: true, ...options };
  }
  function mountTables(host, preset, context, config, options = {}) {
    const Comparison = globalThis.ModelComparisonCore || require('./model-comparison-core.js');
    let unit = globalThis.CodingPlanDisplaySettings?.getTokenUnit() || 'yi';
    let data = points(context, config);
    const expanded = new Set(),
      selectedModels = Object.create(null);
    const tableOptions = { ...presetTableOptions(options), selectedModels, hideDescription: true };
    const render = () => {
      const focused = document.activeElement;
      const selectedButton = focused?.closest?.('[data-preset-model]');
      const focus =
        selectedButton && host.contains(selectedButton)
          ? {
              group: selectedButton.closest('[data-preset-id]').dataset.presetId,
              model: selectedButton.dataset.presetModel,
            }
          : null;
      Comparison.renderPresetComparisons(host, preset, data, unit, 'featured', tableOptions);
      host.insertAdjacentHTML(
        'beforeend',
        `<p class="comparison-method">订阅单价按参考月额度用满计算；各模型额度不相加。${Help.html(host.id + '-priceHelp', '综合单价说明', '订阅综合单价＝首月或每月价格 ÷ 参考月额度，假设额度用满。右上角可切换首月或每月价格，首月价格未知时使用每月价格。按量 API 按实际用量计费；实际成本还受输入、输出及缓存比例影响。未知额度不等于零。')}</p>`
      );
      for (const id of expanded) {
        const card = [...host.querySelectorAll('[data-preset-id]')].find(
          (x) => x.dataset.presetId === id
        );
        if (card) toggle(card, true);
      }
      if (focus) focusModelButton(focus.group, focus.model);
    };
    function findCard(id) {
      return [...host.querySelectorAll('[data-preset-id]')].find(
        (card) => card.dataset.presetId === id
      );
    }
    function focusModelButton(id, model) {
      const button = [...(findCard(id)?.querySelectorAll('[data-preset-model]') || [])].find(
        (button) => button.dataset.presetModel === model
      );
      button?.focus({ preventScroll: true });
    }
    function toggle(card, open) {
      card.querySelectorAll('[data-preset-extra]').forEach((row) => (row.hidden = !open));
      const button = card.querySelector('[data-preset-expand]');
      if (button) {
        button.setAttribute('aria-expanded', String(open));
        button.querySelector('span').textContent = open ? '收起' : '展开全部';
        if (!open) button.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    }
    host.addEventListener('click', (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-preset-expand')) {
        const card = b.closest('[data-preset-id]'),
          open = b.getAttribute('aria-expanded') !== 'true';
        open ? expanded.add(card.dataset.presetId) : expanded.delete(card.dataset.presetId);
        toggle(card, open);
        return;
      }
      if (b.hasAttribute('data-preset-model') && tableOptions.modelFilter) {
        const card = b.closest('[data-preset-id]'),
          id = card.dataset.presetId,
          model = b.dataset.presetModel;
        const group = preset.groups.find((group) => group.id === id);
        if (!group || (model && !group.modelSlugs.includes(model))) return;
        const previous = selectedModels[id] || [];
        if (!model && !previous.length) return;
        const restoreFocus = document.activeElement === b,
          top = card.getBoundingClientRect().top;
        const selection = !model
          ? []
          : previous.includes(model)
            ? previous.filter((slug) => slug !== model)
            : [...previous, model];
        selection.length ? (selectedModels[id] = selection) : delete selectedModels[id];
        card.outerHTML = Comparison.presetComparisonTableHtml(group, data, unit, 'featured', {
          ...tableOptions,
          selectedModelSlugs: selectedModels[id],
          platformSlugs: preset.platformSlugs,
        });
        const next = findCard(id);
        if (expanded.has(id)) toggle(next, true);
        const shift = next.getBoundingClientRect().top - top;
        if (Math.abs(shift) > 1) globalThis.scrollBy({ top: shift, behavior: 'instant' });
        if (restoreFocus) focusModelButton(id, model);
      }
    });
    globalThis.addEventListener('codingplan:token-unit-changed', (event) => {
      unit = event.detail.tokenUnit;
      render();
    });
    render();
    globalThis.StaticContent?.ready(host);
    globalThis.addEventListener('codingplan:price-basis-changed', () => {
      data = points(context, config);
      render();
    });
  }
  return {
    esc,
    url,
    validate,
    score,
    modalities,
    modelPlatformCount,
    modelCard,
    modelGroups,
    points,
    presetTableOptions,
    mountTables,
  };
});
