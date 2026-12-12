(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlanCompare = api;
})(globalThis, function (root) {
  'use strict';
  const UI = root.CodingPlanUI || require('./ui-core.js');
  const Numbers = root.NumberDisplay || require('./number-display.js');
  const EntityData = root.EntityData || require('./entity-data.js');
  const Directory = root.PlanDirectory || require('./plan-directory.js');
  const Platforms = root.PlatformCatalog || require('./platform-catalog.js');
  const Value = root.ComparisonValue || require('./comparison-value.js');
  const Filters = root.CodingPlanFilters || require('./filter-state.js');
  const Help = root.CodingPlanHelp || require('./ui-help.js');
  const Notices = root.ChangeNotices || require('./change-notices.js');
  const esc = UI.escapeHtml;
  const periods = [
    ['月', 'monthlyTokenInM'],
    ['5 小时', 'fiveHourTokenInM'],
    ['周', 'weeklyTokenInM'],
  ];
  const cleanIds = (ids, plans) => Directory.sanitizePins(ids, plans);
  const money = (plan, field) =>
    Numbers.monthlyFee(Directory.priceValue(plan, field), plan.currency || '¥', '未知');
  const planLabel = (plan) => `${plan.platformName} ${plan.name}`;
  const yes = (value) => (value === true ? '支持' : value === false ? '不支持' : '未知');
  const fieldId = (key) => `pc-field-${key}`;
  const planId = (plan) => `pc-plan-${plan.slug}`;
  const relations = (plan, context) => context.relationsByPlanSlug.get(plan.slug) || [];
  const timeRank = (row) => ({ 峰: 0, 谷: 1 })[row.timeTier] ?? 2;
  const tierOrder = (a, b) =>
    timeRank(a) - timeRank(b) || Number(Boolean(a.serviceTier)) - Number(Boolean(b.serviceTier));
  const statusBadge = (plan) =>
    UI.statusLabels[plan.planStatus]
      ? `<span class="tool-tag plan-status" data-plan-status="${esc(plan.planStatus)}">${esc(UI.statusLabels[plan.planStatus])}</span>`
      : '未知';

  function notice(plan, context, field) {
    return Notices.forField(
      context.changes,
      { type: 'plan', platformSlug: plan.platformSlug, planSlug: plan.slug },
      field
    );
  }

  function header(plan, count, priceBasis, context, showModelNotice) {
    const label = planLabel(plan);
    const url = UI.sanitizeUrl(plan.action, '');
    const title =
      plan.planStatus !== 'delisted' && url
        ? `<a class="pc-plan-name" href="${esc(url)}" target="_blank" aria-label="${esc((plan.planStatus === 'restricted' ? '去官网查看 ' : '开通 ') + label)}">${esc(plan.name)} ${UI.externalLinkIcon}</a>`
        : `<strong class="pc-plan-name">${esc(plan.name)}</strong>`;
    const featured =
      plan.featured === true && plan.planStatus !== 'delisted'
        ? '<span class="platform-featured-badge" data-plan-featured-badge>精选</span>'
        : '';
    return `<div class="pc-plan-header">${Platforms.buildPlatformDetailLinkHtml(plan.platformSlug, { label: plan.platformName, className: 'pc-platform-name', ariaLabel: `查看 ${plan.platformName} 平台详情` })}<div class="pc-plan-title"><button type="button" class="tool-button pc-drag" data-drag="${esc(plan.slug)}" aria-label="调整 ${esc(label)} 的顺序" aria-describedby="pc-sort-help" title="拖动排序；也可按左右方向键"${count < 2 ? ' disabled' : ''}><span aria-hidden="true">⠿</span></button>${title}${featured}${notice(plan, context, 'general')}${showModelNotice ? notice(plan, context, 'models') : ''}</div><button type="button" class="ui-icon-button pc-remove" data-remove="${esc(plan.slug)}" aria-label="移除 ${esc(label)}">×</button><div class="pc-price-pair"><span${priceBasis === 'monthly' ? '' : ' class="pc-active-price"'}>首月 <strong>${esc(money(plan, 'firstMonthPrice'))}</strong></span><span${priceBasis === 'monthly' ? ' class="pc-active-price"' : ''}>常规 <strong>${esc(money(plan, 'monthlyPrice'))}</strong>/月</span></div></div>`;
  }

  function metricGuide(unit) {
    return `<div class="pc-metrics pc-metric-guide" aria-hidden="true"><span>档位</span>${periods.map(([label]) => `<span>${label} · ${esc(unit)}</span>`).join('')}<span class="pc-value-heading">价值</span></div>`;
  }

  function metrics(relation, context, tokenUnit, point) {
    const { tierLabel } = EntityData.billingPresentation(
      context.modelBySlug.get(relation.modelSlug),
      relation
    );
    const values = periods
      .map(([label, key], index) => {
        const value = relation.usage?.[key];
        const formatted = Numbers.tokenAmount(value, tokenUnit, '未知');
        const unit = Numbers.finite(value) === null ? '' : ` ${Numbers.tokenUnit(tokenUnit)}`;
        return `<span class="pc-metric-number${index === 0 ? ' pc-primary-number' : ''}" aria-label="${esc(`${label} ${formatted}${unit}`)}">${esc(formatted)}</span>`;
      })
      .join('');
    return `<div class="pc-metrics"><span class="pc-metric-tier">${esc(tierLabel)}</span>${values}<span class="pc-value-cell" data-plan-value="${esc(relation.slug)}">${Value.detail(point, 'pc-value')}</span></div>`;
  }

  // Start with the complete model catalog so moving columns never changes model order.
  function modelsFor(plans, context, modelSlugs) {
    const included = new Set(
      plans.flatMap((plan) => relations(plan, context).map((row) => row.modelSlug))
    );
    return UI.orderedModels(
      context.models.filter((model) => included.has(model.slug)),
      context,
      modelSlugs
    );
  }

  const identical = (values) => values.every((value) => value === values[0]);

  // Ignore relation ids and source order. Compare the full set of tiers for each model.
  function tierValues(rows, points) {
    return JSON.stringify(
      rows
        .map((row) => {
          const point = points.get(row.slug);
          return JSON.stringify([
            row.serviceTier,
            row.contextTier,
            row.timeTier,
            ...periods.map(([, key]) => row.usage?.[key] ?? 'unknown'),
            point && EntityData.comparisonValueMultiple(point),
            point?.officialMonthlyValue,
            point?.officialMonthlyValue != null ? point.originalCurrency : null,
            point?.officialPricingTier && Value.referenceText(point),
          ]);
        })
        .sort()
    );
  }

  function modelRows(model, plans, context, tokenUnit, points, highlighted, diff) {
    const sets = plans.map((plan) =>
      relations(plan, context)
        .filter((row) => row.modelSlug === model.slug)
        .sort(tierOrder)
    );
    if (diff && identical(sets.map((rows) => tierValues(rows, points)))) {
      diff.hidden++;
      return '';
    }
    const coverage = diff && sets.some((rows) => !rows.length);
    const count = Math.max(1, ...sets.map((rows) => rows.length));
    const rowHeader = fieldId(`model-${model.slug}`);
    return `<tbody class="pc-model-group${highlighted ? ' is-selected' : ''}${coverage ? ' pc-coverage' : ''}">${Array.from(
      { length: count },
      (_, index) => {
        const cells = plans
          .map((plan, column) => {
            const rows = sets[column];
            if (index > 0 && rows.length <= 1) return '';
            const relation = rows.length <= 1 ? rows[0] : rows[index];
            const rowspan = rows.length <= 1 ? ` rowspan="${count}"` : '';
            const content = !rows.length
              ? '<span class="pc-unrecorded">未收录</span>'
              : relation
                ? metrics(relation, context, tokenUnit, points.get(relation.slug))
                : '';
            // Adjacent billing rows are independent: no matching of tier meanings across plans.
            return `<td${rowspan} headers="${esc(planId(plan))} ${esc(rowHeader)}"${relation ? ` data-relation="${esc(relation.slug)}"` : ''}>${content}</td>`;
          })
          .join('');
        return `<tr class="pc-model-data${index === 0 ? ' pc-model-start' : ''}${index === count - 1 ? ' pc-model-end' : ''}" id="pc-model-${esc(model.slug)}-${index}" data-model="${esc(model.slug)}">${index === 0 ? `<th class="pc-field pc-model-label" scope="rowgroup" rowspan="${count}" id="${esc(rowHeader)}">${esc(model.name)}</th>` : ''}${cells}</tr>`;
      }
    ).join('')}</tbody>`;
  }

  function section(id, title, count, note = '') {
    return `<tr id="${id}" class="pc-section-title pc-section-anchor"><th colspan="${count + 1}"><div class="pc-section-inner"><div><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}</div></div></th></tr>`;
  }

  function commonItems(lists) {
    const rest = lists.slice(1).map((list) => new Set(list));
    return new Set(lists[0].filter((item) => rest.every((set) => set.has(item))));
  }

  function differenceRows(row, plans, context, models, diff) {
    const common = commonItems(plans.map((plan) => plan.benefits || []));
    return (
      row('model-diff', '模型支持差异', (plan) => {
        const supported = new Set(plan.supportedModels.map((model) => model.slug));
        const names = models
          .filter((model) => !diff.commonModels.has(model.slug) && supported.has(model.slug))
          .map((model) => model.name);
        const tags = UI.modelTags(names, {
          highlightCount: names.length,
          ariaLabel: '模型支持差异',
        });
        const info =
          diff.commonModels.size === models.length ? '' : notice(plan, context, 'models');
        const fallback = diff.commonModels.size ? '仅共同模型' : '未收录';
        return (
          (tags || `<span class="pc-unrecorded">${fallback}</span>`) +
          (info ? `<span class="pc-change">有变更安排</span>${info}` : '')
        );
      }) +
      row('benefit-diff', '权益差异', (plan) => {
        const extra = (plan.benefits || []).filter((item) => !common.has(item));
        return extra.length
          ? extra.map((item) => `<div>${UI.formatInlineMarkdown(item)}</div>`).join('')
          : `<span class="pc-unrecorded">${common.size ? '仅共同权益' : '未收录'}</span>`;
      })
    );
  }

  function basicRows(row, context, { tokenUnit, usdToCnyRate, priceBasis, modelSlugs }, diff) {
    const state = { modelSlugs: null, tokenUnit };
    const valueHelp = Help.html(
      'pc-value-heading-help',
      '价值计算说明',
      '倍数 = 对应官方档位综合参考价 ÷ 当前价格口径综合单价。括号金额 = 月 Token 参考额度 × 同一官方档位综合参考价，按套餐币种显示，是估算参考金额，不代表可兑现余额。套餐总览显示全部模型及档位的最小至最大已知值；部分表示仍有模型或档位的价值未知。各模型的共享额度及参考金额不能相加。首月/每月价格口径只改变倍数，月参考金额不变。点击模型价值可查看实际官方参考档及分项报价。'
    );
    return (
      row(
        'rating',
        '套餐评分',
        (plan) =>
          `<span class="plan-rating" aria-label="${plan.rating > 0 ? esc(plan.rating) + ' 星' : '待评定'}">${plan.rating > 0 ? '★ ' + Number(plan.rating).toFixed(1) : '待评定'}</span>`
      ) +
      [
        ['firstMonthPrice', '首月价格'],
        ['monthlyPrice', '常规月价'],
        ['quarterlyPrice', '季付总价'],
        ['yearlyPrice', '年付总价'],
      ]
        .map(([key, label]) =>
          row(
            key,
            label,
            (plan) =>
              esc(money(plan, key)) +
              (key === 'firstMonthPrice' ? notice(plan, context, 'price') : '')
          )
        )
        .join('') +
      row(
        'monthlyToken',
        '月 Token 参考',
        (plan) =>
          `<strong class="pc-quota-summary">${esc(Filters.formatMonthlyTokens(plan, state))}</strong>${notice(plan, context, 'quota')}`
      ) +
      row(
        'value',
        `价值参考 ${valueHelp}`,
        (plan) => Value.summary(plan, context, state, usdToCnyRate, priceBasis).html
      ) +
      (diff
        ? ''
        : row('models', '支持模型', (plan) => {
            const { models, highlightCount } = UI.orderedModels(
              plan.supportedModels || [],
              context,
              modelSlugs
            );
            return (
              UI.modelTags(
                models.map((model) => model.name),
                { maxRows: 2, highlightCount, ariaLabel: `${planLabel(plan)} 支持模型` }
              ) + notice(plan, context, 'models')
            );
          })) +
      row('domestic', '中国大陆可用', (plan) =>
        yes(context.platformBySlug.get(plan.platformSlug)?.supportsDomestic)
      ) +
      row(
        'harness',
        '接入其他工具',
        (plan) => EntityData.harnessApiBadge(plan.supportsHarnessApi) || '未知'
      ) +
      row('status', '购买状态', statusBadge)
    );
  }

  function notesRows(row, context, diff) {
    const requestRows = [
      ['fiveHours', '5 小时请求'],
      ['weekly', '每周请求'],
      ['monthly', '每月请求'],
    ]
      .map(([key, label]) =>
        row(`request-${key}`, label, (plan) => {
          const value = plan.requestQuota?.[key];
          return value === 'unlimited'
            ? '无限制'
            : Numbers.finite(value) === null
              ? '未知'
              : `${esc(Numbers.count(value))} 次`;
        })
      )
      .join('');
    return (
      requestRows +
      (diff
        ? ''
        : row('benefits', '其他权益', (plan) =>
            plan.benefits?.length
              ? plan.benefits
                  .map((benefit) => `<div>${UI.formatInlineMarkdown(benefit)}</div>`)
                  .join('')
              : '未收录'
          )) +
      row(
        'plan-note',
        '套餐说明',
        (plan) =>
          plan.note
            ? `<details class="pc-cell-notes" data-detail="${esc(plan.slug)}:plan"><summary>查看</summary><div class="pc-notes-content">${UI.formatInlineMarkdownPreserveBreaks(plan.note)}</div></details>`
            : '暂无补充说明',
        (plan) => plan.note || ''
      ) +
      row(
        'model-notes',
        '模型额度说明',
        (plan) => {
          const items = relations(plan, context);
          if (!items.length) return '未收录';
          return `<details class="pc-cell-notes" data-detail="${esc(plan.slug)}:models"><summary>查看</summary><div class="pc-notes-content">${items
            .map((relation) => {
              const { relationLabel } = EntityData.billingPresentation(
                context.modelBySlug.get(relation.modelSlug),
                relation
              );
              return `<details data-detail="${esc(plan.slug)}:model:${esc(relation.slug)}"><summary>${esc(relationLabel)}</summary><div>${relation.note ? UI.formatInlineMarkdownPreserveBreaks(relation.note) : '暂无补充说明'}</div></details>`;
            })
            .join(
              ''
            )}<a href="${esc(UI.route('pricing', { platform: plan.platformSlug, plan: plan.slug }))}">完整价格与额度 →</a></div></details>`;
        },
        (plan) =>
          JSON.stringify(
            relations(plan, context)
              .filter((item) => item.note)
              .map((item) => [
                item.modelSlug,
                item.serviceTier,
                item.contextTier,
                item.timeTier,
                item.note,
              ])
              .sort()
          )
      )
    );
  }

  function render(
    plans,
    context,
    {
      tokenUnit = 'M',
      priceBasis = 'firstMonth',
      usdToCnyRate,
      modelSlugs,
      differencesOnly = false,
    } = {}
  ) {
    if (!plans.length)
      return '<div class="pc-empty"><h2>还没有对比套餐</h2><button type="button" class="tool-button primary" data-add>添加套餐</button></div>';
    const unit = Numbers.tokenUnit(tokenUnit);
    const columns = `<colgroup><col>${plans.map(() => '<col>').join('')}</colgroup>`;
    const { models, highlightCount } = modelsFor(plans, context, modelSlugs);
    const points = new Map(
      plans.flatMap((plan) =>
        Value.selected(plan, context, {}, usdToCnyRate, priceBasis).map((point) => [
          point.slug,
          point,
        ])
      )
    );
    const diff =
      differencesOnly && plans.length > 1
        ? {
            hidden: 0,
            commonModels: commonItems(plans.map((plan) => plan.supportedModels.map((m) => m.slug))),
          }
        : null;
    function row(key, label, renderCell, compareValue) {
      const cells = plans.map(renderCell);
      // Detail links have plan-specific identifiers. Use the underlying notes for those rows.
      const restriction =
        key === 'status' &&
        plans.some((plan) => ['restricted', 'delisted'].includes(plan.planStatus));
      if (diff && !restriction && identical(compareValue ? plans.map(compareValue) : cells)) {
        diff.hidden++;
        return '';
      }
      const id = fieldId(key);
      return `<tr id="pc-row-${key}"><th class="pc-field" scope="row" id="${id}">${label}</th>${cells.map((cell, i) => `<td headers="${esc(planId(plans[i]))} ${id}">${cell}</td>`).join('')}</tr>`;
    }
    const basic =
      (diff ? differenceRows(row, plans, context, models, diff) : '') +
      basicRows(row, context, { tokenUnit, usdToCnyRate, priceBasis, modelSlugs }, diff);
    const notes = notesRows(row, context, diff);
    if (diff) {
      // Keep selected models first, followed by models with different coverage.
      const selected = new Set(models.slice(0, highlightCount));
      const rank = (model) => (selected.has(model) ? 0 : diff.commonModels.has(model.slug) ? 2 : 1);
      models.sort((a, b) => rank(a) - rank(b));
    }
    const quotas =
      models
        .map((model, i) =>
          modelRows(model, plans, context, tokenUnit, points, i < highlightCount, diff)
        )
        .join('') ||
      (!models.length && !diff
        ? `<tbody><tr><td colspan="${plans.length + 1}" class="pc-no-models">未收录模型额度明细</td></tr></tbody>`
        : '');
    const sections = [
      ['pc-basic', '基本信息', basic],
      ['pc-models', '模型额度与价值', quotas, '各模型参考额度不相加'],
      ['pc-notes', '权益说明', notes],
    ].filter(([, , rows]) => rows);
    const jumps = sections
      .map(([id, label]) => `<a href="#${id}" data-jump="${id}">${label}</a>`)
      .join('');
    const body =
      sections
        .map(([id, label, rows, note]) => {
          const heading = section(id, id === 'pc-notes' ? '权益与说明' : label, plans.length, note);
          return id === 'pc-models'
            ? `<tbody>${heading}</tbody>${rows}`
            : `<tbody>${heading}${rows}</tbody>`;
        })
        .join('') ||
      `<tbody><tr><td colspan="${plans.length + 1}" class="pc-no-models">已收录的对比项没有差异</td></tr></tbody>`;
    const toggle =
      plans.length > 1
        ? `<label class="plan-columns-control pc-diff"><input type="checkbox" role="switch" data-differences-only${diff ? ' checked' : ''}><span>只看差异</span><span class="plan-columns-switch" aria-hidden="true"></span></label>`
        : '';
    const count = diff ? `已隐藏 ${diff.hidden} 项` : `${plans.length} 个套餐`;
    return `<section class="pc-board${diff ? ' pc-diff-on' : ''}" aria-label="套餐对比表"><p class="sr-only" id="pc-sort-help">拖动调整套餐顺序，也可以聚焦排序按钮后使用左右方向键、Home 或 End。</p><div class="pc-dock"><div class="pc-dock-tools">${jumps}<span class="pc-position">${count}</span>${toggle}<button type="button" class="tool-button primary pc-add" data-add>＋ 添加套餐</button></div><div class="pc-head-scroll" tabindex="0" role="region" aria-label="套餐表头，可横向滚动"><table class="pc-comparison">${columns}<thead><tr><th class="pc-field"><div class="pc-header-label"><strong>对比项目</strong><span>Token 单位：${esc(unit)}</span></div></th>${plans.map((plan) => `<th scope="col" data-plan-head="${esc(plan.slug)}">${header(plan, plans.length, priceBasis, context, diff && diff.commonModels.size === models.length)}${metricGuide(unit)}</th>`).join('')}</tr></thead></table></div></div><div class="pc-body-scroll" tabindex="0" role="region" aria-label="套餐对比明细，可横向滚动"><table class="pc-comparison" aria-label="套餐对比明细">${columns}<thead class="sr-only"><tr><th scope="col">对比项目</th>${plans.map((plan) => `<th scope="col" id="${esc(planId(plan))}">${esc(planLabel(plan))}</th>`).join('')}</tr></thead>${body}</table></div></section>`;
  }

  function pickerRows(plans, selectedIds, query = '') {
    const selected = new Set(cleanIds(selectedIds, plans));
    const search = UI.searchKey(query);
    const matches = plans.filter(
      (plan) =>
        UI.searchKey(planLabel(plan)).includes(search) || UI.searchKey(plan.slug).includes(search)
    );
    return matches.length
      ? matches
          .map(
            (plan) =>
              `<label class="pc-choice"><input type="checkbox" data-pick="${esc(plan.slug)}" value="${esc(plan.slug)}"${selected.has(plan.slug) ? ' checked' : ''}><span><strong>${esc(plan.platformName)} · ${esc(plan.name)}</strong>${['restricted', 'delisted'].includes(plan.planStatus) ? ` ${statusBadge(plan)}` : ''}</span><span class="pc-choice-price">首月 ${esc(money(plan, 'firstMonthPrice'))}<small>常规 ${esc(money(plan, 'monthlyPrice'))}/月</small></span></label>`
          )
          .join('')
      : '<p class="pc-picker-empty">没有找到匹配套餐</p>';
  }

  return { cleanIds, render, pickerRows };
});
