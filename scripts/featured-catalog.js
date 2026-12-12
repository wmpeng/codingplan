(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FeaturedCatalog = api;
})(globalThis, function () {
  'use strict';
  const UI = globalThis.CodingPlanUI || require('./ui-core.js');
  const Scores = globalThis.BenchmarkScores || require('./benchmark-scores.js');
  const Help =
    globalThis.CodingPlanHelp || (typeof require === 'function' ? require('./ui-help.js') : null);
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
  function modelOffers(model, context) {
    const plans = new Map();
    for (const r of context.planModels) {
      if (r.modelSlug !== model.slug) continue;
      const p = context.planBySlug.get(r.planSlug);
      const platform = p && context.platformBySlug.get(p.platformSlug);
      if (!p || p.planStatus === 'delisted' || !platform || platform.platformStatus === 'delisted')
        continue;
      plans.set(r.planSlug, p);
    }
    return [...plans.values()];
  }
  function modelChannelCounts(model, context) {
    const all = new Set(),
      subscription = new Set(),
      api = new Set();
    const plans = modelOffers(model, context);
    let apiCount = 0;
    for (const p of plans) {
      all.add(p.platformSlug);
      if (p.billingMode === 'payg') {
        api.add(p.platformSlug);
        apiCount++;
      } else subscription.add(p.platformSlug);
    }
    return {
      total: all.size,
      subscription: subscription.size,
      api: api.size,
      planCount: plans.length - apiCount,
      apiCount,
    };
  }
  function modelPlatformCount(model, context) {
    return modelChannelCounts(model, context).total;
  }
  function directoryLinks(model, counts, compact = false) {
    if (!counts.total) return '';
    const params = { model: model.slug };
    const plans = counts.planCount
      ? `<a class="model-offers-link" href="${esc(UI.route('plans', params))}">查看套餐${compact ? '' : ' →'}</a>`
      : '';
    return `<div class="model-actions">${plans}<a class="model-price-link" href="${esc(UI.route('pricing', params))}#pricingDetails">${compact ? '价格与额度' : '比较价格与额度 →'}</a></div>`;
  }
  function modelCardLinksHtml(model, counts) {
    if (counts.total === 0) return '<p class="model-offers-empty">暂无在售平台收录</p>';
    const plansHref = esc(UI.route('plans', { model: model.slug }));
    const pricingHref = esc(UI.route('pricing', { model: model.slug }));
    if (counts.subscription === 0)
      return `<a class="model-price-link model-price-link--solo" href="${pricingHref}">${counts.total} 个按量 API 平台 · 比较价格与额度 →</a>`;
    if (counts.subscription < counts.total)
      return `<a class="model-offers-link" href="${plansHref}">${counts.total} 个平台收录（${counts.subscription} 个订阅）· 查看套餐 →</a><a class="model-price-link" href="${pricingHref}">比较价格与额度（含按量）→</a>`;
    return `<a class="model-offers-link" href="${plansHref}">${counts.total} 个平台收录 · 查看套餐 →</a><a class="model-price-link" href="${pricingHref}">比较价格与额度 →</a>`;
  }
  function modelCard(model, context) {
    const counts = modelChannelCounts(model, context);
    const scores = Scores.keys
      .map((key) => Scores.cardHtml(model, key, context.benchmarks?.[key]))
      .join('');
    return `<article class="model-card" data-model-slug="${esc(model.slug)}"><h3>${esc(model.name)}</h3><p class="model-modality">${esc(modalities(model))}</p><div class="model-scores">${scores}</div>${modelCardLinksHtml(model, counts)}</article>`;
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
        return `<section class="featured-model-group"><div class="section-heading"><div class="featured-model-group-title"><h3>${esc(g.title)}</h3><span class="featured-model-group-description">${desc}</span>${helpHtml}</div><span>${g.modelSlugs.length} 个模型</span></div><div class="model-grid">${g.modelSlugs.map((s) => modelCard(context.modelBySlug.get(s), context)).join('')}</div></section>`;
      })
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
    return { limit: 5, modelFilter: true, download: true, dedupeServiceTiers: true, ...options };
  }
  function tableExportRows(groups) {
    const Comparison = globalThis.ModelComparisonCore || require('./model-comparison-core.js');
    const Numbers = globalThis.NumberDisplay || require('./number-display.js');
    return groups.map((members) => {
      const point = members[0];
      const multiple = globalThis.EntityData.comparisonValueMultiple(point);
      return {
        platformSlug: point.platformSlug,
        modelSlug: point.modelSlug,
        platform: point.platformName || '—',
        model: point.relationLabel || point.modelName || '—',
        unitPrice: Comparison.formatUnitPrice(point.unitPriceCnyPerM, 'yi').split(' / ')[0],
        multiple: multiple === null ? '—' : `${Numbers.amount(multiple)}×`,
        plans: members.map((member) => ({
          name: member.planName || (member.billingMode === 'payg' ? '按量 API' : '订阅'),
          price:
            member.billingMode === 'payg'
              ? '按量'
              : Comparison.formatSubscriptionMonthlyPrice(member, {
                  includeConversion: false,
                  includePeriod: false,
                }),
          quota:
            member.billingMode === 'payg'
              ? '—'
              : member.monthlyTokenInM == null
                ? '未知'
                : Comparison.formatTokenAmount(member.monthlyTokenInM, 'yi'),
        })),
      };
    });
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
    host.addEventListener('click', async (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-preset-export')) {
        if (b.disabled) return;
        const id = b.closest('[data-preset-id]').dataset.presetId;
        const group = preset.groups.find((item) => item.id === id);
        const groups = Comparison.buildPresetComparisonGroups(data, group, 'featured', {
          ...tableOptions,
          selectedModelSlugs: selectedModels[id],
          platformSlugs: preset.platformSlugs,
        });
        b.disabled = true;
        b.setAttribute('aria-busy', 'true');
        try {
          const blob = await globalThis.FeaturedTableExport.render({
            title: `${group.title}套餐比价`,
            date: config.header?.updateDate?.match(/\d{4}[.\/-]\d{2}[.\/-]\d{2}/)?.[0] || '',
            priceBasis: globalThis.EntityData.displayPriceBasis(),
            domain: 'codingplan.fyi',
            rows: tableExportRows(groups),
          });
          const link = document.createElement('a');
          const objectUrl = URL.createObjectURL(blob);
          link.href = objectUrl;
          link.download = `${group.title}套餐比价.png`;
          document.body.append(link);
          link.click();
          link.remove();
          globalThis.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
          globalThis.CodingPlanAnalytics?.track('image_export', {
            area: 'featured_table',
            group: id,
          });
        } catch {
          globalThis.alert('图片保存失败，请重试。');
        } finally {
          b.disabled = false;
          b.removeAttribute('aria-busy');
        }
        return;
      }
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
    modelChannelCounts,
    modelOffers,
    directoryLinks,
    modelPlatformCount,
    modelCard,
    modelGroups,
    points,
    presetTableOptions,
    tableExportRows,
    mountTables,
  };
});
