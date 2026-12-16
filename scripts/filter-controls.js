(function (root) {
  'use strict';
  const escapeHtml = root.CodingPlanUI.escapeHtml;

  const mainlandLabel = '中国大陆可用';

  // Shared markup identity and directory summaries for the five existing pickers.
  const pickers = {
    platform: {
      id: 'homePlatformPicker',
      label: '平台',
      key: 'platformSlugs',
      summary: 'data-picker-count',
    },
    model: {
      id: 'homeModelPicker',
      label: '模型',
      key: 'modelSlugs',
      summary: 'data-picker-count',
    },
    budget: {
      id: 'homeBudgetPicker',
      label: '月价格',
      key: 'budgetCny',
      summary: 'data-budget-label',
    },
    token: {
      id: 'homeTokenPicker',
      label: '月 Token 数',
      key: 'monthlyTokenRange',
      summary: 'data-token-label',
    },
    status: { id: 'homeStatusPicker', label: '状态', summary: 'data-status-label' },
  };
  function optionLabel(item, kind) {
    return item.name || item.slug;
  }

  function valuesFor(state, key) {
    return state[key] === null ? null : Array.isArray(state[key]) ? state[key] : [];
  }

  function platformPlanTitle(value) {
    const [platforms, plans] = value.split('·');
    return `已选 ${platforms} 个平台，${plans} 个套餐`;
  }

  function pickerSummary(key, state, context, { platformPlans = false } = {}) {
    const selected = valuesFor(state, key);
    if (platformPlans && key === 'platformSlugs') {
      const platforms = new Set(
        selected === null ? context.platforms.map((p) => p.slug) : selected
      );
      const plans = new Set(state.planSlugs || []);
      const covered = new Set(platforms);
      let planCount = 0;
      for (const plan of context.plans || []) {
        if (!state.includeDiscontinued && plan.planStatus === 'delisted') continue;
        if (!platforms.has(plan.platformSlug) && !plans.has(plan.slug)) continue;
        covered.add(plan.platformSlug);
        planCount++;
      }
      return `${covered.size}·${planCount}`;
    }
    if (selected === null) return '全部';
    if (!selected.length) return '不限';
    const model = key === 'modelSlugs';
    const featured = model
      ? root.CodingPlanUI.modelPresetSlugs(context.modelGroups, 'featured', context.models)
      : (context.featuredPlatformSlugs || []).filter((slug) =>
          context.platforms.some((platform) => platform.slug === slug)
        );
    if (
      featured.length > 0 &&
      selected.length === featured.length &&
      featured.every((slug) => selected.includes(slug))
    )
      return '精选';
    if (model) {
      for (const [id, label] of [['sota-models', '头部'], ['high-volume-models', '甜品']]) {
        const slugs = root.CodingPlanUI.modelPresetSlugs(context.modelGroups, id, context.models);
        if (slugs.length === selected.length && slugs.every((slug) => selected.includes(slug)))
          return label;
      }
      if (selected.length === 1) {
        const item = context.models.find((item) => item.slug === selected[0]);
        if (item) return optionLabel(item, key);
      }
    }
    return `${selected.length} 项`;
  }

  const rangeKnots = {
    budget: [0, 50, 100, 200, 500, 1000, 2000],
    token: [0, 100, 500, 1000, 4000, 10000],
  };
  function rangeValue(key, position) {
    const knots = rangeKnots[key];
    const part = Math.min(knots.length - 2, Math.floor(position / 100));
    return Math.round(knots[part] + (knots[part + 1] - knots[part]) * (position / 100 - part));
  }
  function rangePosition(key, value) {
    const knots = rangeKnots[key];
    if (value == null || value <= 0) return 0;
    const part = knots.findIndex((n, i) => i < knots.length - 1 && value <= knots[i + 1]);
    if (part < 0) return (knots.length - 1) * 100;
    return Math.round((part + (value - knots[part]) / (knots[part + 1] - knots[part])) * 100);
  }
  const tokenSliderMax = (rangeKnots.token.length - 1) * 100 + 1;
  function buildBudgetPicker(subscriptionOnly) {
    const fields = ['min', 'max']
      .map(
        (bound) =>
          `<label class="budget-range-field"><span>${bound === 'min' ? '最低价' : '最高价'}</span><span class="budget-range-input"><span aria-hidden="true">¥</span><input type="number" inputmode="decimal" min="0" step="any" data-budget-part="${bound}" aria-label="${bound === 'min' ? '最低' : '最高'}月价格（人民币）" aria-describedby="homeBudgetError" placeholder="不限"></span></label>`
      )
      .join('');
    const handles = ['min', 'max']
      .map(
        (bound) =>
          `<button type="button" class="budget-range-handle" data-budget-handle="${bound}" role="slider" aria-label="${bound === 'min' ? '最低' : '最高'}月价格（人民币）" aria-valuemin="0" aria-valuemax="${bound === 'min' ? 600 : 700}"></button>`
      )
      .join('');
    return `<details class="filter-picker" id="homeBudgetPicker"><summary><span class="range-picker-title">月价格</span><span class="filter-picker-value" data-budget-label></span></summary>
      <div class="filter-picker-menu budget-menu" role="group" aria-label="订阅首月价格，按量月支出"><div class="budget-range-control">
        <div class="budget-range-heading"><strong>${subscriptionOnly ? '订阅按首月' : '订阅按首月，按量按月'}</strong><button type="button" class="budget-range-clear" data-budget-clear><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 14 9-9a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-7 7H8l-5-5a1 1 0 0 1 0-1ZM7 10l8 8m-3 2h9"/></svg>清除价格</button></div>
        <div class="budget-range-fields">${fields}</div>
        <div class="budget-range-slider"><div class="budget-range-track"></div><div class="budget-range-fill"></div>${handles}</div>
        <div class="budget-range-knots">${[...rangeKnots.budget, null].map((n, i) => `<button type="button" data-budget-knot="${n == null ? 'unlimited' : n}" style="left:${(i / 7) * 100}%" aria-label="${n == null ? '最高价不限' : `设置价格 ${n} 元`}">${n == null ? '∞' : n}</button>`).join('')}</div>
        ${subscriptionOnly ? '' : '<div class="budget-range-billing"><span>计费方式</span><div class="budget-billing-options" role="group" aria-label="计费方式"><button type="button" data-budget-billing="all">全部</button><button type="button" data-budget-billing="subscription">仅订阅</button><button type="button" data-budget-billing="api">仅按量 API</button></div></div>'}
        <p class="budget-range-error" id="homeBudgetError" role="status" hidden></p>
      </div></div></details>`;
  }
  function buildRangePicker(key, state, subscriptionOnly = false) {
    if (key === 'budget') return buildBudgetPicker(subscriptionOnly);
    const { id, label: title, summary } = pickers[key];
    const factor = root.NumberDisplay.tokenFactor(state.tokenUnit);
    const unit = state.tokenUnit === 'B' ? 'B' : state.tokenUnit === 'M' ? 'M' : '亿';
    return `<details class="filter-picker" id="${id}"><summary><span class="range-picker-title">${title}</span><span class="filter-picker-value" ${summary}></span></summary>
      <div class="filter-picker-menu budget-menu" role="group" aria-label="每月 Token 用量">
        <div class="range-picker-value"><label class="filter-inline"><span>至少</span><span class="range-picker-number"><input type="number" inputmode="decimal" min="0" step="any" data-token-part="min" aria-label="最低月 Token 数（${unit}）" placeholder="不限"><span class="range-picker-unit" data-token-unit-label aria-hidden="true">${unit}</span></span></label></div>
        <div class="range-picker-slider"><input type="range" min="0" max="${tokenSliderMax}" step="1" data-range-picker="token" aria-label="${title}滑块" aria-describedby="${id}Help">
          <div class="range-picker-ticks"><button type="button" class="range-picker-mode" data-range-clear="token" style="--tick-position:0%"><span>不限</span></button>${rangeKnots.token.map((n, i) => (n === 0 ? '' : `<button type="button" data-range-knot="token" data-knot-value="${n}" style="--tick-position:${((i * 100 + 1) / tokenSliderMax) * 100}%" aria-label="最低月用量 ${n / factor} ${unit}"><span>${n / factor}</span></button>`)).join('')}</div></div>
        <p class="filter-help" id="${id}Help">${subscriptionOnly ? '按所选模型的月额度筛选，额度不相加；额度未明确的套餐不参与匹配。' : '按所选模型的月额度筛选，额度不相加；额度未明确的订阅不参与匹配。按量 API 按填写用量估算费用。'}</p>
      </div></details>`;
  }

  const imageInputExplanation =
    '支持把图片作为输入，让模型理解图片内容；仅支持生成图片或音频的模型不计入，未确认的模型不计入。具体上传方式以平台为准。';
  function imageInputControls(id, label = '全部支持图片输入', notice = '') {
    return `<div class="model-image-input-tools"><button type="button" class="model-image-input-select" data-select-image-input>${escapeHtml(label)}</button><span class="model-image-input-help"><button type="button" class="model-image-input-info" data-image-input-help aria-label="什么是图片输入模型" aria-expanded="false" aria-controls="${id}Help" aria-describedby="${id}Help"><span aria-hidden="true">?</span></button><span class="model-image-input-tooltip" id="${id}Help" role="tooltip" hidden>${imageInputExplanation}</span></span></div><p class="model-image-input-notice" data-image-input-notice role="status" ${notice ? '' : 'hidden'}>${escapeHtml(notice)}</p>`;
  }
  function mainlandModelControls(id) {
    return `<div class="model-image-input-tools"><button type="button" class="model-image-input-select" data-select-mainland-models>全部${mainlandLabel}</button><span class="model-image-input-help"><button type="button" class="model-image-input-info" data-model-mainland-help aria-label="中国大陆可用模型说明" aria-expanded="false" aria-controls="${id}MainlandHelp" aria-describedby="${id}MainlandHelp"><span aria-hidden="true">?</span></button><span class="model-image-input-tooltip" id="${id}MainlandHelp" role="tooltip" hidden>按本站中国大陆可用口径选择模型，实际使用还取决于平台的网络、支付及接入条件。</span></span></div>`;
  }
  function platformShortcutControls(id, labels = {}, notice = '') {
    return `<div class="platform-shortcut-tools model-image-input-tools"><button type="button" class="model-image-input-select" data-platform-shortcut="mainland">${escapeHtml(labels.mainland || `全部${mainlandLabel}平台`)}</button><span class="platform-shortcut-help"><button type="button" class="model-image-input-info" data-platform-help aria-label="中国大陆可用说明" aria-expanded="false" aria-controls="${id}Help" aria-describedby="${id}Help"><span aria-hidden="true">?</span></button><span class="model-image-input-tooltip" id="${id}Help" role="tooltip" hidden>选择已确认无需境外网络、且有境内支付途径的平台；未确认的不计入。工具账号与安装可能另有要求，购买状态请另行查看。<br>已选中不符合的平台时，仅保留其中符合的；否则选择全部符合的平台。之后仍可手动增减。</span></span></div><p class="model-image-input-notice" data-platform-shortcut-notice role="status" ${notice ? '' : 'hidden'}>${escapeHtml(notice)}</p>`;
  }
  function buildPicker({
    id,
    label,
    key,
    summary,
    items,
    state,
    groups,
    context,
    platformPlans = false,
  }) {
    const model = key === 'modelSlugs';
    const rawSelected = valuesFor(state, key);
    const selected = rawSelected === null ? items.map((item) => item.slug) : rawSelected || [];
    const countText = pickerSummary(key, state, context, { platformPlans });
    const options = platformPlans
      ? root.CodingPlanPlatformPlanPicker.optionsHtml(context)
      : items
          .map((item) => {
            const value = String(item.slug);
            return `<label data-filter-option data-search-text="${escapeHtml(optionLabel(item, key))}"><input type="checkbox" value="${escapeHtml(value)}" ${selected.includes(value) ? 'checked' : ''}><span>${escapeHtml(optionLabel(item, key))}</span></label>`;
          })
          .join('');
    const searchLabel = platformPlans ? '平台或套餐' : label;
    return `<details class="filter-picker${platformPlans ? ' platform-plan-picker' : ''}" data-picker="${escapeHtml(key)}" id="${escapeHtml(id)}">
      <summary><span>${escapeHtml(label)}</span><span class="filter-picker-count filter-picker-value" ${platformPlans ? `title="${platformPlanTitle(countText)}" ` : ''}${summary}>${escapeHtml(countText)}</span>${model ? '<span class="model-match-warning" data-model-match-warning hidden>需要同时包含</span>' : ''}</summary>
      <div class="filter-picker-menu" role="group" aria-label="选择${escapeHtml(label)}">
        <input type="search" data-picker-search placeholder="搜索${escapeHtml(searchLabel)}" aria-label="搜索${escapeHtml(searchLabel)}">
        <div class="filter-picker-tools"><button type="button" data-picker-action="clear">清空</button><button type="button" data-picker-action="all">全选</button>${model ? '' : '<button type="button" data-picker-action="default" disabled>精选平台</button>'}${platformPlans ? '<button type="button" data-picker-action="featured-plans" disabled>精选套餐</button>' : ''}<span class="picker-selection-count" role="status" aria-live="polite" aria-atomic="true">已选 <strong ${model ? 'data-model-selected-count' : 'data-platform-selected-count'}>${selected.length}</strong><span class="picker-count-divider"> / </span>共 ${items.length}</span></div>
        ${model ? `<div class="model-preset-options" role="group" aria-label="精选模型"><div class="model-preset-segments"><button type="button" data-model-preset="featured" data-picker-action="default" aria-label="全部精选模型" aria-pressed="false" disabled>全部精选模型</button><span class="model-preset-divider" aria-hidden="true"></span><button type="button" data-model-preset="sota-models" aria-label="${escapeHtml(root.CodingPlanUI.modelGroupLabel(groups, 'sota-models'))}" aria-pressed="false" disabled>${escapeHtml(root.CodingPlanUI.modelGroupLabel(groups, 'sota-models'))}</button><button type="button" data-model-preset="high-volume-models" aria-label="${escapeHtml(root.CodingPlanUI.modelGroupLabel(groups, 'high-volume-models'))}" aria-pressed="false" disabled>${escapeHtml(root.CodingPlanUI.modelGroupLabel(groups, 'high-volume-models'))}</button></div></div><p class="model-preset-error" data-model-preset-error hidden>精选名单暂时无法加载。<button type="button" data-retry-model-presets>重试</button></p>` : ''}
        ${model ? `<div class="model-shortcut-tools">${imageInputControls(id)}${mainlandModelControls(id)}</div><p class="model-image-input-notice" data-mainland-model-notice role="status" hidden></p>` : `${platformShortcutControls(id)}<p class="model-preset-error" data-platform-preset-error hidden>精选名单暂时无法加载。<button type="button" data-retry-model-presets>重试</button></p>`}
        <div data-picker-options>${options}</div><p class="filter-search-empty" role="status" hidden>没有匹配结果，试试其他关键词。</p>
        ${model ? `<div class="model-match-setting" data-model-match-setting hidden><label class="model-match-check"><input type="checkbox" data-model-require-all aria-describedby="${id}MatchHelp" aria-controls="${id}MatchConfirm" aria-expanded="false"><span>需要同时包含</span></label><p id="${id}MatchHelp">同一套餐需同时支持全部所选模型，且每个模型都满足用量等条件，可能大幅减少匹配方案。</p><div class="model-match-confirm" id="${id}MatchConfirm" data-model-match-confirm hidden><p data-model-match-impact>开启后，同一套餐必须同时满足全部所选模型，可能没有匹配结果。确认后生效。</p><div><button type="button" data-model-match-action="confirm">确认开启</button><button type="button" data-model-match-action="cancel">取消</button></div></div></div>` : ''}
        <div class="picker-mobile-footer"><button type="button" data-picker-close>完成</button></div>
      </div>
    </details>`;
  }

  const statusExclusions = { restricted: '排除购买受限' };
  function buildStatusPicker(includeHistory = false, planStatusOnly = false) {
    const subject = planStatusOnly ? '套餐' : '平台';
    const { id, label, summary } = pickers.status;
    return `<details class="filter-picker status-picker" id="${id}">
      <summary aria-label="${label}"><span class="status-picker-title">${label}</span><span class="filter-picker-value" ${summary}>不限</span></summary>
      <div class="filter-picker-menu" role="group" aria-label="${includeHistory ? '状态筛选' : '排除状态'}"><div class="filter-picker-tools"><button type="button" data-clear-status aria-label="清除状态排除条件">清除</button></div>${Object.entries(
        statusExclusions
      )
        .map(
          ([value, label]) =>
            `<label><input type="checkbox" data-status-exclude="${value}"><span>${label}${subject}</span></label>`
        )
        .join(
          ''
        )}${includeHistory ? `<div class="status-picker-history"><label><input type="checkbox" ${planStatusOnly ? 'data-filter-field="includeDiscontinued"' : 'data-include-delisted'}><span>包含已下架${subject}</span></label></div>` : ''}</div>
    </details>`;
  }
  const featuredLabels = { platforms: '只看精选平台', plans: '只看精选套餐', pricing: '显示精选' };
  function render({ policy, state, context }) {
    const { full, pricing, plansPage, planStatusOnly, platformHub, purchaseTool } = policy;
    const featuredCatalog = platformHub || plansPage || pricing;
    const domesticSwitch = `<label class="platform-access-filter"><span class="filter-control-text">${mainlandLabel}</span><span class="toggle-switch"><input type="checkbox" role="switch" data-platform-domestic><span class="toggle-slider" aria-hidden="true"></span></span></label>`;
    const pricingAccess = pricing
      ? `<div class="pricing-access">${domesticSwitch}<span class="model-image-input-help"><button type="button" class="model-image-input-info" data-pricing-access-help aria-label="中国大陆可用筛选说明" aria-expanded="false" aria-controls="pricingAccessHelp" aria-describedby="pricingAccessHelp"><span aria-hidden="true">?</span></button><span class="model-image-input-tooltip" id="pricingAccessHelp" role="tooltip" hidden>仅展示支持中国大陆网络和支付方式的平台，且模型须符合本站的大陆可用规则。</span></span></div>`
      : '';
    const { platforms, models } = context;
    return `<section class="filter-state-bar surface-panel${full ? '' : ' home-filter-panel'}${platformHub ? ' platform-hub-filters' : plansPage ? ' plan-featured-filters' : pricing ? ' pricing-featured-filters' : ''}" aria-label="统一筛选">
      ${featuredCatalog ? `<div class="platform-filter-row"><fieldset class="platform-filter-fields" data-featured-filter-fields ${platformHub ? 'data-platform-filter-fields' : plansPage ? 'data-plan-filter-fields' : 'data-pricing-filter-fields'}><legend class="sr-only">${platformHub ? '平台' : plansPage ? '套餐' : '价格与额度'}筛选条件</legend>` : ''}
      <div class="filter-state-grid">
      ${platformHub ? '' : buildPicker({ ...pickers.platform, label: pricing ? '平台和套餐' : pickers.platform.label, items: platforms, state, context, platformPlans: pricing })}
      ${buildPicker({ ...pickers.model, items: models, state, groups: context.modelGroups, context })}
      ${buildRangePicker('budget', state, plansPage)}${buildRangePicker('token', state, plansPage)}
      ${buildStatusPicker(purchaseTool, planStatusOnly)}
      ${full ? '' : `<div class="usage-entry-control"><span>使用方式</span><select id="homeUsageEntry" data-custom-select data-filter-field="usageEntry" aria-label="使用方式">${root.PurchaseGuide.entryOptions.map((option) => `<option value="${option.value}">${escapeHtml(option.label)}</option>`).join('')}</select></div>`}
      ${platformHub ? domesticSwitch : ''}${plansPage ? '<label class="plan-harness-filter"><span class="filter-control-text">可接入到其他工具</span><span class="toggle-switch"><input type="checkbox" role="switch" data-filter-field="harnessApiRequired"><span class="toggle-slider" aria-hidden="true"></span></span></label>' : ''}</div>
      ${featuredCatalog ? `<\/fieldset>${pricingAccess}<div class="platform-featured-control"><button type="button" class="platform-featured-button" data-catalog-featured ${platformHub ? 'data-platform-featured' : plansPage ? 'data-plan-featured' : 'data-pricing-featured'} aria-pressed="false">${featuredLabels[platformHub ? 'platforms' : plansPage ? 'plans' : 'pricing']}</button><button type="button" data-hub-retry-featured hidden>重试精选名单</button></div></div>` : ''}
      <div class="filter-state-footer">
      ${full ? '' : `<div class="filter-state-controls home-sort-control"><span>排序</span><select id="homeSort" data-custom-select data-home-sort aria-label="排序">${root.PurchaseGuide.sortOptions.map((option) => `<option value="${option.value}" ${state.sort === option.value ? 'selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}</select></div>`}
      <div class="filter-state-actions">${pricing ? '' : `<button type="button" data-filter-action="reset"${purchaseTool && !platformHub && !plansPage ? ' title="显示全部平台与模型，已下架内容需单独勾选"' : ''}>${platformHub || plansPage ? '重置筛选' : full ? '显示全部' : '恢复默认'}</button>`}${full && !platformHub && !plansPage ? `<button type="button" data-filter-action="restore-defaults" title="${pricing ? '恢复精选模型、精选订阅套餐及精选平台的按量 API' : '选择精选平台与精选模型，已下架内容需单独勾选'}">${pricing ? '恢复默认' : '显示精选'}</button>` : ''}</div>${full ? '</div>' : '</div></div>'}
      </section>`;
  }
  function directoryControls(host, view, state) {
    const controls = [];
    function add(selector, label, read, options = {}) {
      const element = host.querySelector(selector) || document.querySelector(selector);
      if (element) controls.push({ element, label, read, paused: true, ...options });
    }
    for (const [kind, descriptor] of Object.entries(pickers)) {
      const { id, key, summary } = descriptor;
      const platformPlans = view === 'pricing' && kind === 'platform';
      const label = platformPlans ? '平台和套餐' : descriptor.label;
      add(
        '#' + id,
        label,
        (el) => {
          const value = el.querySelector('[' + summary + ']').textContent;
          const active =
            kind === 'status'
              ? value !== '不限'
              : kind === 'budget'
                ? (state().billingMode !== undefined &&
                    state().billingMode !== 'all' &&
                    view !== 'plans') ||
                  state()[key] != null
                : state()[key] != null;
          return [active, platformPlans ? platformPlanTitle(value) : value];
        },
        { picker: true }
      );
    }
    function segments(selector, label, display = false) {
      add(
        selector,
        label,
        (el) => {
          const buttons = [...el.querySelectorAll('button')],
            index = buttons.findIndex((button) => button.classList.contains('is-active'));
          return [index > 0, buttons[index]?.textContent || ''];
        },
        { display }
      );
    }
    function checkbox(selector, label, options) {
      add(
        selector,
        label,
        (el) => {
          const checked = el.querySelector('input').checked;
          return [checked, checked ? '开启' : '关闭'];
        },
        options
      );
    }
    if (view === 'pricing') checkbox('.pricing-access', mainlandLabel, { paused: false });
    else checkbox('.platform-access-filter', mainlandLabel);
    checkbox('.plan-harness-filter', '可接入到其他工具');
    add(
      '.platform-featured-control',
      featuredLabels[view],
      (el) => {
        const checked =
          el.querySelector('[data-catalog-featured]').getAttribute('aria-pressed') === 'true';
        return [checked, checked ? '开启' : '关闭'];
      },
      { paused: false }
    );
    segments('.usage-color-control', '颜色', true);
    segments('.usage-benchmark-control', '评分', true);
    segments('.usage-scale-control', '坐标轴', true);
    return controls;
  }
  function mountRelaxations(host, noun, unit) {
    const box = document.createElement('div');
    box.className = 'plan-relax';
    box.hidden = true;
    host.prepend(box);
    let choices;
    box.addEventListener('click', (event) => {
      const button = event.target.closest('[data-relax]');
      if (!button) return;
      const { patch } = choices[button.dataset.relax];
      document.getElementById('toolFilters').filterController.setState(patch, 'manual');
    });
    return (items) => {
      choices = items;
      box.hidden = !items.length;
      box.innerHTML = box.hidden ? '' : '暂无符合全部条件的' + noun +
        items.map(({ label, count }, index) =>
          `<button type="button" class="tool-button" data-relax="${index}">${escapeHtml(label)} · ${count} ${unit}</button>`
        ).join('');
    };
  }

  function updateCounts(host, counts, unit) {
    for (const [key, totals] of Object.entries(counts)) {
      const selector = key === 'planSlugs' ? '[data-plan-option]' :
        `[data-picker="${key}"] [data-filter-option]`;
      for (const label of host.querySelectorAll(selector)) {
        const input = label.querySelector('input');
        const total = String(totals.get(input.value) || 0);
        if (label.dataset.planTotal === total) continue;
        label.dataset.planTotal = total;
        const name = label.dataset.searchText || label.querySelector('.platform-plan-copy span').textContent;
        input.setAttribute('aria-label', `${name}，${total} ${unit}`);
      }
    }
  }

  root.CodingPlanFilterControls = {
    mountRelaxations,
    updateCounts,
    render,
    pickerSummary,
    platformPlanTitle,
    directoryControls,
    imageInputControls,
    platformShortcutControls,
    statusExclusions,
    mainlandLabel,
    range: {
      knots: rangeKnots,
      value: rangeValue,
      position: rangePosition,
      tokenSliderMax,
    },
  };
})(globalThis);
