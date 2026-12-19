(function (root) {
  'use strict';
  const Filters = root.CodingPlanFilters;
  if (!Filters) return;
  const Controls = root.CodingPlanFilterControls;
  const Popovers = root.CodingPlanFilterPopovers;
  const { statusExclusions } = Controls;
  const { value: rangeValue, position: rangePosition } = Controls.range;
  function syncNumberInput(input, value) {
    if (document.activeElement === input && input.value !== '' && Number(input.value) === value)
      return;
    input.value = value ?? '';
  }
  const platformShortcutKinds = {
    mainland: { label: Controls.mainlandLabel },
  };
  let presetPromise;
  function loadGroups(context) {
    if (!presetPromise)
      presetPromise = root.CodingPlanToolPage.loadPreset().catch((error) => {
        presetPromise = null;
        throw error;
      });
    return presetPromise.then((doc) => {
      context.modelGroups = doc.groups || [];
      context.featuredPlatformSlugs = doc.platformSlugs || [];
      return context.modelGroups;
    });
  }
  function mount(options) {
    const opts = options || {},
      policy = Filters.createViewPolicy(opts);
    const { full, pricing, plansPage, planStatusOnly, platformHub, purchaseTool } = policy;
    const hasDomesticSwitch = platformHub || pricing;
    const featuredCatalog = platformHub || plansPage || pricing;
    const Url = root.CodingPlanFilterUrl;
    const host = opts.element || document.getElementById('homepageUnifiedFiltersMount');
    const context = opts.context || root.codingplanEntityContext;
    if (!host || !context || !root.EntityData) return false;
    if (host.filterController) return true;
    const config = opts.config || root.appConfig || {};
    const platforms = context.platforms,
      models = context.models;
    let state = policy.createDefaults(
      config,
      root.CodingPlanDisplaySettings?.getTokenUnit() || 'yi'
    );
    const defaults = Filters.cloneControlState(state);
    let budgetControl, platformPlanPicker;
    const urlSchema = Url.sharedSchema(context, policy);
    let resetUrl = false;
    let featuredOnly = false;
    if (opts.featuredPreset) {
      context.modelGroups = opts.featuredPreset.groups || [];
      context.featuredPlatformSlugs = opts.featuredPreset.platformSlugs || [];
    }
    let groupsReady = Array.isArray(context.modelGroups),
      initialPresetPending = !full || pricing,
      pendingAll = false,
      imageInputNotice = '',
      mainlandModelNotice = '',
      platformShortcutNotice = '';
    const platformCandidates = () =>
      platforms.filter(Filters.isMainlandPlatform).map((platform) => platform.slug);
    const selectedPlatforms = () =>
      state.platformSlugs === null
        ? platforms.map((platform) => platform.slug)
        : [
            ...new Set([
              ...state.platformSlugs,
              ...state.planSlugs
                .map((slug) => context.planBySlug.get(slug)?.platformSlug)
                .filter(Boolean),
            ]),
          ];
    function platformShortcutAction(kind) {
      const eligible = platformCandidates(kind);
      const selected = selectedPlatforms();
      const retain = selected.some((slug) => !eligible.includes(slug));
      return {
        label: `${retain ? '仅保留' : '全部'}${platformShortcutKinds[kind].label}平台`,
        slugs: retain ? selected.filter((slug) => eligible.includes(slug)) : eligible,
        retain,
      };
    }
    function selectPlatformShortcut(kind, source = 'manual') {
      if (!Object.hasOwn(platformShortcutKinds, kind)) return false;
      const { slugs, retain } = platformShortcutAction(kind);
      if (!slugs.length) {
        platformShortcutNotice = platformCandidates(kind).length
          ? '当前勾选没有符合项，已保留原选择。'
          : '目前没有确认符合该条件的平台，已保留原选择。';
        pendingAll = false;
        render();
        return false;
      }
      if (pricing && retain) {
        state.platformSlugs = (state.platformSlugs || []).filter((slug) => slugs.includes(slug));
        state.planSlugs = state.planSlugs.filter((slug) =>
          slugs.includes(context.planBySlug.get(slug)?.platformSlug)
        );
      } else {
        state.platformSlugs = slugs;
        state.planSlugs = [];
      }
      publish(source);
      return true;
    }
    const imageInputSlugs = models
      .filter(root.EntityData.supportsImageInput)
      .map((model) => model.slug);
    const mainlandModelSlugs = models.filter(Filters.isMainlandModel).map((model) => model.slug);
    function modelShortcutAction(eligibleSlugs, label) {
      const eligible = new Set(eligibleSlugs);
      const selected =
        state.modelSlugs === null ? models.map((model) => model.slug) : state.modelSlugs;
      const retain = selected.some((slug) => !eligible.has(slug));
      return {
        label: `${retain ? '仅保留' : '全部'}${label}`,
        slugs: retain ? selected.filter((slug) => eligible.has(slug)) : [...eligibleSlugs],
      };
    }
    const imageInputAction = () => modelShortcutAction(imageInputSlugs, '支持图片输入');
    const mainlandModelAction = () =>
      modelShortcutAction(mainlandModelSlugs, Controls.mainlandLabel);
    function selectImageInputModels(source = 'manual') {
      const { slugs } = imageInputAction();
      if (!slugs.length) {
        imageInputNotice = imageInputSlugs.length
          ? '当前所选模型中没有图片输入模型，请先选择支持图片输入的模型。'
          : '目前没有确认支持图片输入的模型。';
        pendingAll = false;
        render();
        return false;
      }
      state.modelSlugs = slugs;
      state.modelMatch = 'any';
      publish(source);
      return true;
    }
    function selectMainlandModels(source = 'manual') {
      const { slugs } = mainlandModelAction();
      if (!slugs.length) {
        mainlandModelNotice = mainlandModelSlugs.length
          ? '当前所选模型中没有中国大陆可用模型，已保留原选择。'
          : '目前没有确认符合中国大陆可用条件的模型，已保留原选择。';
        pendingAll = false;
        render();
        return false;
      }
      state.modelSlugs = slugs;
      state.modelMatch = 'any';
      publish(source);
      return true;
    }
    const presetSlugs = (id) => root.CodingPlanUI.modelPresetSlugs(context.modelGroups, id, models);
    const featuredPlatforms = () =>
      (context.featuredPlatformSlugs || []).filter((slug) =>
        platforms.some((platform) => platform.slug === slug)
      );
    const canRestoreDefaults = () =>
      groupsReady && featuredPlatforms().length > 0 && presetSlugs('featured').length > 0;
    const pricingDefaults = () => Filters.createPricingDefaultState(context, config, state.tokenUnit);
    function applyDefaultSelection() {
      if (pricing) {
        const { platformSlugs, planSlugs, modelSlugs, budgetCny } = pricingDefaults();
        Object.assign(state, { platformSlugs, planSlugs, modelSlugs, budgetCny });
      } else {
        state.platformSlugs = featuredPlatforms();
        state.modelSlugs = presetSlugs('featured');
      }
    }
    function resetFilters(featured = false) {
      if (featured && !canRestoreDefaults()) return false;
      budgetControl?.resetDraft();
      state = Filters.cloneControlState(defaults);
      if (featuredCatalog) featuredOnly = false;
      if (featured) applyDefaultSelection();
      resetPickerSearches();
      resetUrl = !full || featured || featuredCatalog;
      publish(platformHub || plansPage ? 'reset' : 'manual');
      return true;
    }
    const sameSelection = (slugs) =>
      Array.isArray(state.modelSlugs) &&
      slugs.length === state.modelSlugs.length &&
      slugs.every((slug) => state.modelSlugs.includes(slug));
    function selectionPreset() {
      if (state.modelSlugs === null) return 'all';
      if (!state.modelSlugs.length) return 'clear';
      if (groupsReady && sameSelection(presetSlugs('featured'))) return 'featured';
      return (
        (context.modelGroups || []).find((group) => sameSelection(presetSlugs(group.id)))?.id ||
        'custom'
      );
    }
    function sortPickerOptions(key) {
      const picker = host.querySelector(`[data-picker="${key}"]`);
      if (!picker) return;
      const items = key === 'modelSlugs' ? models : platforms;
      const featured = key === 'modelSlugs' ? presetSlugs('featured') : featuredPlatforms();
      const positions = new Map(items.map((item, index) => [item.slug, index]));
      const featuredPositions = new Map(featured.map((slug, index) => [slug, index]));
      const selected =
          pricing && key === 'platformSlugs' && state.platformSlugs !== null
            ? selectedPlatforms()
            : state[key],
        selectedPositions = new Map(
          (selected?.length < items.length ? selected : []).map((slug, index) => [slug, index])
        );
      const rank = (slug) => {
        const index = positions.get(slug);
        if (key === 'platformSlugs' && items[index].platformStatus === 'delisted')
          return featured.length + items.length + index;
        if (selectedPositions.has(slug)) return selectedPositions.get(slug) - items.length;
        return featuredPositions.get(slug) ?? featured.length + index;
      };
      const list = picker.querySelector('[data-picker-options]');
      [...list.children]
        .sort((a, b) => rank(a.querySelector('input').value) - rank(b.querySelector('input').value))
        .forEach((option) => list.append(option));
    }
    function resetPickerSearches() {
      for (const search of host.querySelectorAll('[data-picker-search]')) {
        if (search.value) {
          search.value = '';
          // 复用普通名单和平台/套餐两级名单各自的搜索与展开逻辑。
          search.dispatchEvent(new Event('input', { bubbles: true }));
        }
        search.closest('[data-picker]').querySelector('[data-picker-options]').scrollTop = 0;
      }
    }
    function selectModelPreset(id, source = 'manual') {
      if (id !== 'all' && !groupsReady) return false;
      const slugs = id === 'all' ? null : presetSlugs(id);
      if (slugs && !slugs.length) return false;
      state.modelSlugs = slugs;

      state.modelMatch = 'any';
      sortPickerOptions('modelSlugs');
      publish(source);
      return true;
    }
    const params = new URLSearchParams(location.search),
      platform = params.get('platform');
    const model = params.get('model');
    const validPlatform = platforms.some((x) => x.slug === platform);
    const validModel = models.some((x) => x.slug === model);
    const saved = Url.read(urlSchema);
    const explicitSelection =
      validPlatform ||
      validModel ||
      saved.modelSlugs?.length ||
      (pricing && saved.planSlugs?.length > 0) ||
      (pricing &&
        (context.planBySlug.has(params.get('plan')) ||
          context.planModels.some((row) => row.slug === params.get('relation'))));
    function applyInitialPreset() {
      if (!initialPresetPending || !canRestoreDefaults()) return false;
      applyDefaultSelection();
      initialPresetPending = false;
      return true;
    }
    if (saved.snapshot) {
      initialPresetPending = false;
      const {
        snapshot,
        restricted,
        history,
        domestic,
        featuredOnly: featured,
        ...conditions
      } = saved;
      Object.assign(state, conditions);
      state[planStatusOnly ? 'excludedPlanStatuses' : 'excludedPlatformStatuses'] = restricted
        ? ['restricted']
        : [];
      if (planStatusOnly) state.includeDiscontinued = history === true;
      else state.platformStatusMax = history ? 'delisted' : 'restricted';
      if (hasDomesticSwitch) state.mainlandRequired = domestic === true;
      featuredOnly = featuredCatalog && featured === true;
      if (!state.modelSlugs || state.modelSlugs.length < 2) state.modelMatch = 'any';
    } else {
      if (explicitSelection) initialPresetPending = false;
      else applyInitialPreset();
      if (validPlatform && !platformHub) state.platformSlugs = [platform];
      if (validModel) state.modelSlugs = [model];
      else if (saved.modelSlugs?.length) {
        state.modelSlugs = saved.modelSlugs;
        if (saved.modelMatch === 'all') state.modelMatch = 'all';
      }
      if (pricing && saved.planSlugs?.length) {
        state.planSlugs = saved.planSlugs;
        state.platformSlugs = validPlatform ? [platform] : [];
      }
      if (!plansPage && saved.billingMode) state.billingMode = saved.billingMode;
    }
    host.innerHTML = Controls.render({ policy, state, context });
    const singleSelects = root.CodingPlanSingleSelect.mountAll(host);
    Popovers.bindSelectionHelp(host);
    const controller = {
      getState: () => Filters.cloneState(state),
      hasInitialSelection: !saved.snapshot && Boolean(explicitSelection),
      context,
      config,
      isFeaturedOnly: () => featuredOnly,
      hasCustomPricingFilters() {
        if (!pricing) return false;
        const base = pricingDefaults();
        // 大陆开关和显示偏好在精选中仍生效。名单只比较成员，不比较勾选顺序。
        return (
          ['platformSlugs', 'planSlugs', 'modelSlugs', 'excludedPlanStatuses'].some((key) => {
            const picked = state[key] || [];
            const initial = base[key] || [];
            return picked.length !== initial.length || initial.some((slug) => !picked.includes(slug));
          }) ||
          ['modelMatch', 'billingMode', 'includeDiscontinued'].some((key) => state[key] !== base[key]) ||
          ['budgetCny', 'monthlyTokenRange'].some((key) =>
            ['min', 'max'].some((part) => (state[key]?.[part] ?? null) !== (base[key]?.[part] ?? null))
          )
        );
      },
      getModelFocus() {
        const picked = state.modelSlugs;
        if ((pricing && featuredOnly) || !picked?.length || picked.length === models.length) return {};
        // Default curated lists are not an explicit model request.
        if ((pricing || !full) && selectionPreset() === 'featured') return {};
        return { modelSlugs: picked, modelMatch: state.modelMatch };
      },
      selectModelPreset,
      getModelPreset: selectionPreset,
      selectImageInputModels,
      getImageInputActionLabel: () => imageInputAction().label,
      getImageInputNotice: () => imageInputNotice,
      selectMainlandModels,
      selectPlatformShortcut,
      getPlatformShortcutLabels: () =>
        Object.fromEntries(
          Object.keys(platformShortcutKinds).map((kind) => [
            kind,
            platformShortcutAction(kind).label,
          ])
        ),
      getPlatformShortcutNotice: () => platformShortcutNotice,
      setState: (patch, source = 'manual') => {
        budgetControl?.resetDraft();
        if ((plansPage || platformHub) && patch.featuredOnly === false) featuredOnly = false;
        if (Object.hasOwn(patch, 'apiOnly') && !Object.hasOwn(patch, 'billingMode'))
          patch = { ...patch, billingMode: patch.apiOnly ? 'payg' : 'all' };
        if (Object.hasOwn(patch, 'platformSlugs') && !Object.hasOwn(patch, 'planSlugs'))
          patch = { ...patch, planSlugs: [] };
        state = Filters.cloneControlState({ ...state, ...patch });
        if (!state.modelSlugs || state.modelSlugs.length < 2) state.modelMatch = 'any';
        if (Object.hasOwn(patch, 'modelSlugs')) sortPickerOptions('modelSlugs');
        publish(source);
      },
      reset: () => resetFilters(!full),
      restoreDefaults: () => resetFilters(true),
    };
    budgetControl = root.CodingPlanBudgetRange.mount(host.querySelector('#homeBudgetPicker'), {
      getState: () => state,
      onChange: (patch, source) => {
        Object.assign(state, patch);
        publish(source);
      },
      subscriptionOnly: plansPage,
    });
    host.filterController = controller;
    if (pricing)
      platformPlanPicker = root.CodingPlanPlatformPlanPicker.mount(
        host.querySelector('[data-picker="platformSlugs"]'),
        {
          context,
          getState: () => state,
          onChange: (patch) => controller.setState(patch),
        }
      );
    if (!full) root.CodingPlanHomeFilters = controller;
    const positionStatusPanel = () => Popovers.positionStatusPanel(host);
    const positionSelectionPanels = () => Popovers.positionSelectionPanels(host);
    function render() {
      const restoreDefaults = host.querySelector(
        full ? '[data-filter-action="restore-defaults"]' : '[data-filter-action="reset"]'
      );
      if (restoreDefaults) restoreDefaults.disabled = !canRestoreDefaults();
      for (const [key, items] of [
        ['platformSlugs', platforms],
        ['modelSlugs', models],
      ]) {
        const picker = host.querySelector(`[data-picker="${key}"]`),
          selected = state[key];
        if (!picker) continue;
        if (!picker.open) sortPickerOptions(key);
        const summary = picker.querySelector('[data-picker-count]');
        const platformPlans = pricing && key === 'platformSlugs';
        summary.textContent = Controls.pickerSummary(key, state, context, { platformPlans });
        if (platformPlans) summary.title = Controls.platformPlanTitle(summary.textContent);
        picker.querySelectorAll('[data-filter-option] input').forEach((el) => {
          el.checked = selected === null || selected.includes(el.value);
        });
        const count = picker.querySelector(
          '[data-model-selected-count], [data-platform-selected-count]'
        );
        const selectedCount = picker.querySelectorAll('[data-filter-option] input:checked').length;
        if (count.textContent !== String(selectedCount)) count.textContent = selectedCount;
      }
      const platformPicker = host.querySelector('[data-picker="platformSlugs"]');
      if (platformPicker) {
        platformPicker.querySelector('[data-picker-action="default"]').disabled = !Array.isArray(
          context.featuredPlatformSlugs
        );
        if (pricing) {
          platformPicker.querySelector('[data-picker-action="featured-plans"]').disabled =
            !featuredPlatforms().length || !pricingDefaults().planSlugs.length;
        }
        platformPicker.querySelectorAll('[data-platform-shortcut]').forEach((button) => {
          button.textContent = platformShortcutAction(button.dataset.platformShortcut).label;
        });
        const platformNotice = platformPicker.querySelector('[data-platform-shortcut-notice]');
        platformNotice.hidden = !platformShortcutNotice;
        platformNotice.textContent = platformShortcutNotice;
      }
      if (featuredCatalog) {
        if (hasDomesticSwitch)
          host.querySelector('[data-platform-domestic]').checked = state.mainlandRequired;
        const available = platformHub ? featuredPlatforms().length > 0 : canRestoreDefaults();
        const toggle = host.querySelector('[data-catalog-featured]');
        toggle.disabled = !plansPage && !available && !featuredOnly;
        toggle.setAttribute('aria-pressed', String(featuredOnly));
        const fields = host.querySelector('[data-featured-filter-fields]');
        const paused = pricing && featuredOnly;
        fields.disabled = paused;
        fields.inert = paused;
        fields.setAttribute('aria-disabled', String(paused));
        host.querySelector(
          '[data-filter-action="reset"], [data-filter-action="restore-defaults"]'
        ).disabled = paused || (pricing && !available);
        fields.closest('.filter-state-bar').classList.toggle('is-featured-mode', paused);
        host.querySelector('[data-hub-retry-featured]').hidden = available;
      }
      const modelPicker = host.querySelector('[data-picker="modelSlugs"]');
      modelPicker.querySelector('[data-select-image-input]').textContent = imageInputAction().label;
      const notice = modelPicker.querySelector('[data-image-input-notice]');
      notice.hidden = !imageInputNotice;
      notice.textContent = imageInputNotice;
      modelPicker.querySelector('[data-select-mainland-models]').textContent =
        mainlandModelAction().label;
      const mainlandNotice = modelPicker.querySelector('[data-mainland-model-notice]');
      mainlandNotice.hidden = !mainlandModelNotice;
      mainlandNotice.textContent = mainlandModelNotice;
      const modelCount = state.modelSlugs === null ? models.length : state.modelSlugs.length;
      const strict = state.modelMatch === 'all' && modelCount > 1;
      modelPicker.querySelector('[data-model-match-setting]').hidden = modelCount < 2;
      modelPicker.querySelector('[data-model-match-setting]').dataset.active = String(strict);
      modelPicker.querySelector('[data-model-require-all]').checked = strict || pendingAll;
      modelPicker
        .querySelector('[data-model-require-all]')
        .setAttribute('aria-expanded', String(pendingAll));
      modelPicker.querySelector('[data-model-match-warning]').hidden = !strict;
      modelPicker.querySelector('[data-model-match-confirm]').hidden = !pendingAll;
      const preset = selectionPreset();
      modelPicker.querySelectorAll('[data-model-preset]').forEach((button) => {
        button.disabled = !groupsReady;
        if (button.dataset.modelPreset !== 'featured') {
          const label = root.CodingPlanUI.modelGroupLabel(
            context.modelGroups,
            button.dataset.modelPreset
          );
          button.textContent = label;
          button.setAttribute('aria-label', label);
        }
        button.setAttribute('aria-pressed', String(button.dataset.modelPreset === preset));
      });
      modelPicker.querySelector('[data-picker-action="default"]').disabled = !groupsReady;
      host.querySelectorAll('[data-filter-field]').forEach((el) => {
        const v = state[el.dataset.filterField];
        if (el.type === 'checkbox') el.checked = !!v;
        else el.value = v;
      });
      const sortSelect = host.querySelector('[data-home-sort]');
      if (sortSelect) sortSelect.value = state.sort;
      singleSelects.sync();
      const includeDelisted = host.querySelector('[data-include-delisted]');
      if (includeDelisted) includeDelisted.checked = state.platformStatusMax === 'delisted';
      const statusPicker = host.querySelector('#homeStatusPicker');
      if (statusPicker) {
        const excluded = planStatusOnly
          ? state.excludedPlanStatuses
          : state.excludedPlatformStatuses;
        const labels = excluded.map((status) => statusExclusions[status]);
        const hasPlatforms = !!includeDelisted && state.platformStatusMax === 'delisted';
        const hasPlans =
          !!statusPicker.querySelector('[data-filter-field="includeDiscontinued"]') &&
          state.includeDiscontinued;
        if (hasPlatforms || hasPlans) labels.push('包含已下架');
        const label = labels.join('、') || '不限';
        statusPicker.querySelector('[data-status-label]').textContent = label;
        statusPicker.querySelector('summary').setAttribute('aria-label', `状态：${label}`);
        statusPicker.querySelectorAll('[data-status-exclude]').forEach((el) => {
          el.checked = excluded.includes(el.dataset.statusExclude);
        });
      }
      const factor = root.NumberDisplay.tokenFactor(state.tokenUnit);
      budgetControl.sync();
      const tokens = host.querySelector('[data-token-part]');
      if (tokens) {
        syncNumberInput(
          tokens,
          state.monthlyTokenRange?.min == null ? null : state.monthlyTokenRange.min / factor
        );
        tokens.style.setProperty('--token-digits', String(Math.max(4, tokens.value.length)));
        host.querySelector('[data-token-unit-label]').textContent =
          state.tokenUnit === 'B' ? 'B' : state.tokenUnit === 'M' ? 'M' : '亿';
        tokens.setAttribute(
          'aria-label',
          `最低月 Token 数（${state.tokenUnit === 'B' ? 'B' : state.tokenUnit === 'M' ? 'M' : '亿'}）`
        );
        host.querySelector('[data-token-label]').textContent = state.monthlyTokenRange
          ? `≥ ${Filters.targetTokens(state) / factor} ${state.tokenUnit === 'B' ? 'B' : state.tokenUnit === 'M' ? 'M' : '亿'}`
          : '不限';
      }
      host.querySelectorAll('[data-range-picker="token"]').forEach((slider) => {
        const value = state.monthlyTokenRange?.min;
        const unit = state.tokenUnit === 'B' ? 'B' : state.tokenUnit === 'M' ? 'M' : '亿';
        slider.value = value == null ? 0 : rangePosition('token', value) + 1;
        slider.style.setProperty(
          '--range-fill',
          `${((Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min))) * 100}%`
        );
        slider.setAttribute(
          'aria-valuetext',
          value == null ? '不限' : `至少 ${value / factor} ${unit}`
        );
        host.querySelectorAll('[data-range-knot="token"]').forEach((button) => {
          const n = Number(button.dataset.knotValue);
          button.querySelector('span').textContent = n / factor;
          button.setAttribute('aria-label', `最低月用量 ${n / factor} ${unit}`);
          button.setAttribute('aria-pressed', String(value === n));
        });
      });
      host
        .querySelector('[data-range-clear="token"]')
        ?.setAttribute('aria-pressed', String(!state.monthlyTokenRange));
      platformPlanPicker?.sync();
      positionSelectionPanels();
    }
    function publish(source = 'manual', persist = false) {
      policy.constrain(state);
      if (!['init', 'catalog', 'display'].includes(source)) initialPresetPending = false;
      imageInputNotice = '';
      mainlandModelNotice = '';
      platformShortcutNotice = '';
      pendingAll = false;
      state.tokenUnit = root.CodingPlanDisplaySettings?.getTokenUnit() || state.tokenUnit;
      const clean = Filters.cloneState(state);
      if (!full) {
        root.__codingplanUnifiedFiltersState = clean;
        root.__codingplanHomeApi?.setUnifiedFilters(clean);
      }
      if (opts.onChange) opts.onChange(clean, { source, featuredOnly });
      if (persist || !['init', 'catalog', 'display'].includes(source)) {
        const remove = ['platform', 'model', 'order'];
        if (resetUrl && !params.has('plan') && !params.has('relation'))
          Url.clear(urlSchema, remove);
        else
          Url.replace(
            urlSchema,
            {
              ...state,
              snapshot: true,
              featuredOnly,
              restricted:
                state[
                  planStatusOnly ? 'excludedPlanStatuses' : 'excludedPlatformStatuses'
                ].includes('restricted'),
              history: planStatusOnly
                ? state.includeDiscontinued
                : state.platformStatusMax === 'delisted',
              domestic: hasDomesticSwitch && state.mainlandRequired,
            },
            { remove, delay: source === 'range' }
          );
        resetUrl = false;
      }
      render();
      root.dispatchEvent(
        new CustomEvent('codingplan:filters-changed', {
          detail: { state: clean, source, full },
        })
      );
    }
    host.addEventListener('input', (event) => {
      const el = event.target;
      if (el.matches('[data-range-picker="token"]')) {
        const position = Number(el.value);
        state.monthlyTokenRange =
          position === 0 ? null : { min: rangeValue('token', position - 1), max: null };
        publish('range');
        return;
      }
      if (el.matches('[data-picker-search]')) {
        const q = root.CodingPlanUI.searchKey(el.value);
        const platformPicker = el.closest('[data-picker="platformSlugs"]');
        const matches = [];
        for (const option of el.closest('.filter-picker-menu').querySelectorAll('[data-filter-option]')) {
          const platform = platformPicker && context.platformBySlug.get(option.querySelector('input').value);
          option.hidden = platform
            ? !root.CodingPlanUI.platformMatch(platform, q)
            : !root.CodingPlanUI.searchKey(option.dataset.searchText).includes(q);
          if (platform && !option.hidden) matches.push(platform);
        }
        if (platformPicker) root.CodingPlanAnalytics?.platformSearch?.('platform_picker', el.value, matches);
        const menu = el.closest('.filter-picker-menu');
        menu.querySelector('.filter-search-empty').hidden = [
          ...menu.querySelectorAll('[data-filter-option]'),
        ].some((x) => !x.hidden);
        positionSelectionPanels();
        return;
      }
      if (el.matches('[data-token-part]')) {
        if (el.validity.badInput) return;
        state.monthlyTokenRange =
          el.value === ''
            ? null
            : {
                min:
                  Math.max(0, Number(el.value)) * root.NumberDisplay.tokenFactor(state.tokenUnit),
                max: null,
              };
        publish();
      }
    });
    host.addEventListener('focusout', (event) => {
      const el = event.target;
      if (el.matches('[data-token-part]'))
        el.value =
          state.monthlyTokenRange?.min == null
            ? ''
            : state.monthlyTokenRange.min / root.NumberDisplay.tokenFactor(state.tokenUnit);
    });
    host.addEventListener('change', (event) => {
      const el = event.target;
      if (hasDomesticSwitch && el.matches('[data-platform-domestic]')) {
        state.mainlandRequired = el.checked;
        publish();
      } else if (el.matches('[data-status-exclude]')) {
        state[planStatusOnly ? 'excludedPlanStatuses' : 'excludedPlatformStatuses'] = [
          ...host.querySelectorAll('[data-status-exclude]:checked'),
        ].map((input) => input.dataset.statusExclude);
        publish();
      } else if (el.matches('[data-include-delisted]')) {
        state.platformStatusMax = el.checked ? 'delisted' : 'restricted';
        publish();
      } else if (el.matches('[data-model-require-all]')) {
        if (!el.checked) {
          state.modelMatch = 'any';
          publish();
          return;
        }
        pendingAll = true;
        render();
        host.querySelector('[data-model-match-action="confirm"]').focus({ preventScroll: true });
      } else if (el.matches('[data-home-sort]')) {
        state.sort = el.value;
        publish('sort');
      } else if (el.matches('[data-filter-field]')) {
        state[el.dataset.filterField] = el.type === 'checkbox' ? el.checked : el.value;
        publish(el.dataset.filterField === 'sort' ? 'sort' : 'manual');
      } else if (el.matches('[data-filter-option] input')) {
        const picker = el.closest('[data-picker]');
        state[picker.dataset.picker] = [
          ...picker.querySelectorAll('[data-filter-option] input:checked'),
        ].map((x) => x.value);
        if (picker.dataset.picker === 'modelSlugs') {
          if (state.modelSlugs.length < 2) state.modelMatch = 'any';
        }
        publish();
      }
    });
    host.addEventListener('click', (event) => {
      const el = event.target.closest('button');
      if (!el) return;
      if (el.hasAttribute('data-catalog-featured')) {
        featuredOnly = !featuredOnly;
        host.querySelectorAll('details[open]').forEach((picker) => {
          picker.open = false;
        });
        publish('featured-mode');
        return;
      }
      if (el.hasAttribute('data-select-image-input')) {
        selectImageInputModels();
        return;
      }
      if (el.hasAttribute('data-select-mainland-models')) {
        selectMainlandModels();
        return;
      }
      if (el.dataset.platformShortcut) {
        selectPlatformShortcut(el.dataset.platformShortcut);
        return;
      }
      if (
        el.hasAttribute('data-retry-model-presets') ||
        el.hasAttribute('data-hub-retry-featured')
      ) {
        refreshGroups();
        return;
      }
      if (el.dataset.modelPreset) {
        selectModelPreset(el.dataset.modelPreset);
        return;
      }
      if (el.dataset.modelMatchAction) {
        const confirm = el.dataset.modelMatchAction === 'confirm' && pendingAll;
        pendingAll = false;
        if (confirm) {
          if (state.modelSlugs === null) state.modelSlugs = models.map((m) => m.slug);
          state.modelMatch = 'all';
          publish();
        } else render();
        host.querySelector('[data-model-require-all]').focus({ preventScroll: true });
        return;
      }
      if (el.dataset.pickerAction) {
        const key = el.closest('[data-picker]').dataset.picker;
        if (key === 'modelSlugs' && el.dataset.pickerAction === 'default') {
          selectModelPreset('featured');
          return;
        }
        if (pricing && el.dataset.pickerAction === 'featured-plans') {
          const { planSlugs } = pricingDefaults();
          if (!planSlugs.length) return;
          state.platformSlugs = [];
          state.planSlugs = planSlugs;
          publish();
          return;
        }
        if (key === 'platformSlugs' && el.dataset.pickerAction === 'default') {
          const slugs = featuredPlatforms();
          if (!slugs.length) return;
          state.platformSlugs = slugs;
          state.planSlugs = [];
          publish();
          return;
        }
        if (key === 'modelSlugs') {
          state.modelMatch = 'any';
        }
        if (key === 'platformSlugs') state.planSlugs = [];
        state[key] =
          el.dataset.pickerAction === 'clear'
            ? []
            : el.dataset.pickerAction === 'all'
              ? null
              : defaults[key];
        if (key === 'modelSlugs') sortPickerOptions('modelSlugs');
      } else if (el.dataset.rangeKnot || el.dataset.rangeClear) {
        const key = el.dataset.rangeKnot || el.dataset.rangeClear;
        const value = el.dataset.rangeClear ? null : Number(el.dataset.knotValue);
        if (key === 'token')
          state.monthlyTokenRange = value == null ? null : { min: value, max: null };
      } else if (el.hasAttribute('data-clear-status')) {
        state[planStatusOnly ? 'excludedPlanStatuses' : 'excludedPlatformStatuses'] = [];
      } else if (el.dataset.filterAction === 'reset') {
        controller.reset();
        return;
      } else if (el.dataset.filterAction === 'restore-defaults') {
        controller.restoreDefaults();
        return;
      } else if (el.hasAttribute('data-picker-close')) {
        const d = el.closest('details[open]');
        if (d) {
          pendingAll = false;
          render();
          d.open = false;
          d.querySelector('summary')?.focus({ preventScroll: true });
        }
        return;
      } else return;
      publish();
    });
    host.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const d = event.target.closest('details[open]');
        if (d) {
          pendingAll = false;
          render();
          d.open = false;
          d.querySelector('summary').focus({ preventScroll: true });
        }
      }
    });
    document.addEventListener('click', (event) => {
      host.querySelectorAll('details[open]').forEach((d) => {
        if (!d.contains(event.target)) {
          d.open = false;
          if (pendingAll) {
            pendingAll = false;
            render();
          }
        }
      });
    });
    function selectAllIfCleared(key) {
      if (plansPage || platformHub || !Array.isArray(state[key]) || state[key].length) return;
      if (key === 'platformSlugs' && state.planSlugs.length) return;
      state[key] = null;
      // Only normalize the checklist; keep display state and persist the selection.
      publish('display', true);
    }
    host.querySelector('[data-picker="modelSlugs"]').addEventListener('toggle', (event) => {
      if (event.target.open) sortPickerOptions('modelSlugs');
      if (!event.target.open) {
        if (pendingAll) {
          pendingAll = false;
          render();
        }
        selectAllIfCleared('modelSlugs');
      }
      positionSelectionPanels();
    });
    host.querySelector('#homeStatusPicker')?.addEventListener('toggle', positionStatusPanel);
    host.querySelectorAll('#homeBudgetPicker, #homeTokenPicker').forEach((picker) => {
      picker.addEventListener('toggle', positionSelectionPanels);
    });
    host.querySelector('[data-picker="platformSlugs"]')?.addEventListener('toggle', (event) => {
      if (event.target.open) platformPlanPicker?.onOpen();
      else selectAllIfCleared('platformSlugs');
      sortPickerOptions('platformSlugs');
      positionSelectionPanels();
    });
    root.addEventListener('resize', positionSelectionPanels);
    root.addEventListener('scroll', positionSelectionPanels, { passive: true });
    root.visualViewport?.addEventListener('resize', positionSelectionPanels);
    root.addEventListener('codingplan:token-unit-changed', () => publish('display'));
    root.addEventListener('codingplan:price-basis-changed', () => publish('display'));
    host.dataset.mounted = '1';
    document.body.classList.add(full ? 'tool-unified-active' : 'homepage-unified-active');
    publish('init');
    function refreshGroups() {
      host.querySelectorAll('[data-retry-model-presets]').forEach((button) => {
        button.disabled = true;
      });
      loadGroups(context)
        .then(() => {
          groupsReady = true;
          applyInitialPreset();
          host.querySelector('[data-model-preset-error]').hidden = true;
          if (!platformHub) host.querySelector('[data-platform-preset-error]').hidden = true;
          publish('catalog');
          root.dispatchEvent(new Event('codingplan:filters-ready'));
        })
        .catch(() => {
          host.querySelector('[data-model-preset-error]').hidden = false;
          if (!platformHub) host.querySelector('[data-platform-preset-error]').hidden = false;
        })
        .finally(() => {
          host.querySelectorAll('[data-retry-model-presets]').forEach((button) => {
            button.disabled = false;
          });
        });
    }
    refreshGroups();
    return true;
  }
  root.CodingPlanFilterUI = { mount, loadGroups };
  if (!document.getElementById('homepageUnifiedFiltersMount')) return;
  function start() {
    if (!mount()) root.setTimeout(start, 250);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(globalThis);
