(function (root, factory) {
  const api = factory(
    root.EntityData || (typeof require === 'function' ? require('./entity-data.js') : null),
    root.NumberDisplay || (typeof require === 'function' ? require('./number-display.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CodingPlanFilters = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (EntityData, Numbers) {
  'use strict';
  const UI = globalThis.CodingPlanUI || require('./ui-core.js');

  const DEFAULTS = Object.freeze({
    platformSlugs: null,
    planSlugs: [],
    modelSlugs: null,
    modelMatch: 'any',
    budgetCny: null,
    billingMode: 'all',
    harnessApiRequired: false,
    mainlandRequired: false,
    monthlyTokenRange: null,
    tokenUnit: 'yi',
    platformStatusMax: 'restricted',
    excludedPlatformStatuses: [],
    excludedPlanStatuses: [],
    planStatusOnly: false,
    includeDiscontinued: false,
  });

  const STATUS_RANK = { open: 0, restricted: 1, delisted: 2 };
  function isMainlandModel(model) {
    return model?.supportsDomestic === true;
  }
  function isMainlandPlatform(platform) {
    return platform?.supportsDomestic === true;
  }
  // Keep existing in-session filters usable after the two middle states merge.
  const normalizeStatus = (status) =>
    status === 'limited' || status === 'paused' ? 'restricted' : status;

  function arrayOrNull(value) {
    if (value === null) return null;
    if (!Array.isArray(value)) return [];
    return [
      ...new Set(value.map((item) => String(item == null ? '' : item).trim()).filter(Boolean)),
    ];
  }

  function cloneRange(range) {
    if (!range || typeof range !== 'object') return null;
    const min = nullableNumber(range.min);
    const max = nullableNumber(range.max);
    if (min === null && max === null) return null;
    return { min, max };
  }

  function nullableNumber(value) {
    if (
      value === null ||
      value === undefined ||
      typeof value === 'boolean' ||
      (typeof value === 'string' && !value.trim())
    )
      return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function entitySelection(value) {
    const selection = arrayOrNull(value);
    return selection && selection.length ? selection : null;
  }

  function normalizeState(raw, options) {
    const input = raw || {};
    const opts = options || {};
    const base =
      opts.mode === 'full'
        ? {
            ...DEFAULTS,
            platformSlugs: null,
            modelSlugs: null,
            platformStatusMax: 'delisted',
            includeDiscontinued: true,
          }
        : DEFAULTS;
    const platformStatusMax = normalizeStatus(input.platformStatusMax);
    const planSlugs = arrayOrNull(input.planSlugs) || [];
    const platformSelection =
      input.platformSlugs === undefined ? base.platformSlugs : input.platformSlugs;
    return {
      platformSlugs: planSlugs.length
        ? arrayOrNull(platformSelection)
        : entitySelection(platformSelection),
      planSlugs,
      // Empty model picks mean unrestricted, while preserving the cleared checklist.
      modelSlugs: arrayOrNull(input.modelSlugs === undefined ? base.modelSlugs : input.modelSlugs),
      modelMatch: input.modelMatch === 'all' ? 'all' : 'any',
      // Migrate old saved inputs at the boundary; all consumers use one billing choice.
      billingMode: ['all', 'subscription', 'payg'].includes(input.billingMode)
        ? input.billingMode
        : input.apiOnly === true
          ? 'payg'
          : 'all',
      harnessApiRequired: input.harnessApiRequired === true,
      usageEntry: ['codex', 'claude-code', 'third-party', 'program'].includes(input.usageEntry)
        ? input.usageEntry
        : 'any',
      sort: ['balanced', 'volume', 'cost', 'quality'].includes(input.sort)
        ? input.sort
        : 'balanced',
      mainlandRequired: input.mainlandRequired === true,
      monthlyTokenRange: cloneRange(input.monthlyTokenRange),
      tokenUnit: ['M', 'B'].includes(input.tokenUnit) ? input.tokenUnit : 'yi',
      budgetCny: cloneRange(input.budgetCny === undefined ? base.budgetCny : input.budgetCny),
      platformStatusMax:
        STATUS_RANK[platformStatusMax] === undefined ? base.platformStatusMax : platformStatusMax,
      excludedPlatformStatuses: [
        ...new Set(
          (arrayOrNull(input.excludedPlatformStatuses) || [])
            .map(normalizeStatus)
            .filter((status) => status === 'restricted')
        ),
      ],
      excludedPlanStatuses: [
        ...new Set(
          (arrayOrNull(input.excludedPlanStatuses) || [])
            .map(normalizeStatus)
            .filter((status) => status === 'restricted')
        ),
      ],
      planStatusOnly: input.planStatusOnly === true,
      includeDiscontinued:
        input.includeDiscontinued === undefined
          ? base.includeDiscontinued
          : input.includeDiscontinued === true,
    };
  }

  function cloneState(state) {
    return normalizeState(JSON.parse(JSON.stringify(state || {})));
  }

  // Controls distinguish a cleared checklist from select-all. Published business
  // state treats a cleared platform list as unrestricted unless individual plans remain.
  function cloneControlState(state) {
    const copy = normalizeState(state);
    if (Array.isArray(state?.platformSlugs) && !state.platformSlugs.length) copy.platformSlugs = [];
    return copy;
  }

  function readDefaults(config) {
    const configured = config && config.homepageFilters && config.homepageFilters.defaults;
    return normalizeState(configured || DEFAULTS);
  }

  function createDefaultState(config, options) {
    const mode = options && options.mode;
    if (mode === 'full') return normalizeState({}, { mode: 'full' });
    const state = readDefaults(config);
    const preset = options && options.featuredPreset;
    if (preset) {
      state.platformSlugs = arrayOrNull(preset.platformSlugs);
      state.modelSlugs = arrayOrNull(UI.modelPresetSlugs(preset.groups));
    }
    return state;
  }

  // One policy owns page defaults and the constraints reapplied after every edit.
  // constrain mutates the caller-owned control state; it does not change eligibility.
  function createViewPolicy(options = {}) {
    const full = options.mode === 'full';
    const pricing = full && options.view === 'pricing';
    const plansPage = full && options.view === 'plans';
    const platformHub = full && options.view === 'platforms';
    const planStatusOnly = plansPage || pricing;
    const purchaseTool = full;
    function constrain(state) {
      state.planStatusOnly = planStatusOnly;
      if (!pricing) state.planSlugs = [];
      if (planStatusOnly) {
        state.platformStatusMax = 'delisted';
        state.excludedPlatformStatuses = [];
      } else state.excludedPlanStatuses = [];
      if (!platformHub) state.mainlandRequired = false;
      if (plansPage) state.billingMode = 'subscription';
      if (!plansPage) state.harnessApiRequired = false;
      if (full) state.usageEntry = 'any';
      if (platformHub) {
        state.platformSlugs = null;
        state.includeDiscontinued = false;
      }
      if (!full) {
        state.includeDiscontinued = false;
        state.platformStatusMax = 'restricted';
      }
      return state;
    }
    function createDefaults(config, tokenUnit = 'yi') {
      const state = createDefaultState(config, { mode: full ? 'full' : 'home' });
      state.platformSlugs = plansPage ? [] : null;
      state.modelSlugs = plansPage || platformHub ? [] : null;
      state.tokenUnit = tokenUnit;
      state.modelMatch = 'any';
      if (purchaseTool) {
        state.platformStatusMax = 'restricted';
        state.includeDiscontinued = false;
      }
      return constrain(state);
    }
    return {
      full,
      pricing,
      plansPage,
      platformHub,
      planStatusOnly,
      purchaseTool,
      createDefaults,
      constrain,
    };
  }

  // Use individual picks so users can edit the featured preset in the ordinary filters.
  function createPricingDefaultState(context, config, tokenUnit = 'yi') {
    const state = createViewPolicy({ mode: 'full', view: 'pricing' }).createDefaults(
      config,
      tokenUnit
    );
    const platformSlugs = context.featuredPlatformSlugs || [];
    state.planSlugs = context.plans
      .filter(
        (plan) => planStatusMatches(plan, state) && EntityData.isFeaturedOffer(plan, platformSlugs)
      )
      .map((plan) => plan.slug);
    // With no current featured offers, keep the featured platform scope instead of opening all platforms.
    state.platformSlugs = state.planSlugs.length ? [] : platformSlugs.slice();
    state.modelSlugs = UI.modelPresetSlugs(context.modelGroups, 'featured', context.models || []);
    return state;
  }

  // The temporary featured view checks offer eligibility independently of user picks.
  function createFeaturedState(context, config, view, tokenUnit = 'yi') {
    const state = createViewPolicy({ mode: 'full', view }).createDefaults(config, tokenUnit);
    state.platformSlugs = [
      ...new Set([
        ...(context.featuredPlatformSlugs || []),
        ...context.plans
          .filter((plan) => EntityData.isFeaturedOffer(plan, context.featuredPlatformSlugs))
          .map((plan) => plan.platformSlug),
      ]),
    ].filter((slug) => context.platforms.some((platform) => platform.slug === slug));
    state.modelSlugs = UI.modelPresetSlugs(context.modelGroups, 'featured', context.models || []);
    return state;
  }

  function toCny(value, currency, rate) {
    const number = nullableNumber(value);
    if (number === null) return null;
    const normalized = String(currency || '¥')
      .trim()
      .toUpperCase();
    if (['¥', '￥', 'CNY', 'RMB'].includes(normalized)) return number;
    if (['$', 'USD', 'US$'].includes(normalized)) {
      const factor = Number(rate);
      return Number.isFinite(factor) && factor > 0 ? number * factor : null;
    }
    return null;
  }

  // Public period prices are resolved by the generator; never substitute a
  // different period when the selected price or currency conversion is unknown.
  function subscriptionCost(plan, rate, basis = 'firstMonth') {
    return toCny(EntityData.subscriptionPrice(plan, basis), plan?.currency, rate);
  }

  function inRange(value, range) {
    if (!range) return true;
    const number = nullableNumber(value);
    if (number === null) return false;
    if (range.min !== null && number < range.min) return false;
    if (range.max !== null && number > range.max) return false;
    return true;
  }

  function selectedMatch(value, selected) {
    if (selected === null || !selected.length) return true;
    return selected.includes(String(value || ''));
  }

  // Browsing a catalog with every model selected must not require model details.
  // Explicit "all models in one plan" matching remains a real requirement.
  function catalogModelSelection(selected, match, models) {
    if (match === 'all' || !selected?.length || !models?.length) return selected;
    const slugs = new Set(selected);
    return models.every((model) => slugs.has(model.slug)) ? null : selected;
  }

  function platformStatusMatches(platform, state) {
    const status = platform.platformStatus || 'open';
    return (
      (STATUS_RANK[status] || 0) <= STATUS_RANK[state.platformStatusMax] &&
      !state.excludedPlatformStatuses.includes(status)
    );
  }

  function planStatusMatches(plan, state) {
    const status = plan.planStatus || 'open';
    return (
      (state.includeDiscontinued || status !== 'delisted') &&
      (!state.planStatusOnly || !state.excludedPlanStatuses.includes(status))
    );
  }

  function modelMatch(models, selected, mode) {
    if (selected === null || !selected.length) return true;
    const available = new Set(
      (models || []).map((model) => (typeof model === 'string' ? model : model.slug))
    );
    return mode === 'all'
      ? selected.every((slug) => available.has(slug))
      : selected.some((slug) => available.has(slug));
  }

  // Store Token ranges in M; unit changes never alter the underlying requirement.
  function tokenInRange(value, range) {
    if (!range) return true;
    if (value === 'unlimited') return range.max === null;
    return inRange(value, range);
  }

  function monthlyOptions(plan, state, context) {
    const rows =
      plan.monthlyTokenOptions ||
      (
        (context && context.relationsByPlanSlug && context.relationsByPlanSlug.get(plan.slug)) ||
        []
      ).map((row) => ({ modelSlug: row.modelSlug, value: row.usage && row.usage.monthlyTokenInM }));
    return rows.filter((row) => selectedMatch(row.modelSlug, state.modelSlugs));
  }

  function monthlyPlanMatches(plan, state, context) {
    if (!state.monthlyTokenRange) return true;
    const rows = monthlyOptions(plan, state, context);
    const matches = (row) => tokenInRange(row.value, state.monthlyTokenRange);
    return state.modelMatch === 'all' && state.modelSlugs?.length
      ? state.modelSlugs.every((slug) => rows.some((row) => row.modelSlug === slug && matches(row)))
      : rows.some(matches);
  }

  function formatMonthlyTokens(plan, state) {
    const rows = monthlyOptions(plan, state);
    const values = rows
      .map((row) => row.value)
      .filter((value) => typeof value === 'number' && Number.isFinite(value));
    if (!values.length) return '未知';
    const unit = Numbers.tokenUnit(state.tokenUnit);
    const format = (value) => Numbers.tokenAmount(value, state.tokenUnit);
    const min = Math.min(...values),
      max = Math.max(...values);
    const text = `${format(min)}${min === max ? '' : '–' + format(max)} ${unit}`;
    return (
      text +
      (values.length + rows.filter((row) => row.value === 'unlimited').length < rows.length
        ? '（部分）'
        : '')
    );
  }

  function modelSuggestions(models, query, countFor) {
    const text = UI.searchKey(query);
    if (!text) return [];
    const matches = models
      .map(({ name, slug }) => {
        const keys = [UI.searchKey(name), UI.searchKey(slug)];
        return {
          name,
          slug,
          rank: Math.min(
            ...keys.map((k) => (k === text ? 0 : k.startsWith(text) ? 1 : k.includes(text) ? 2 : 3))
          ),
        };
      })
      .filter((item) => item.rank < 3)
      .sort((a, b) => a.rank - b.rank);
    const suggestions = [];
    for (const model of matches) {
      const count = countFor(model.slug);
      if (count) suggestions.push({ ...model, count });
      if (suggestions.length === 5) break;
    }
    return suggestions;
  }

  function singleRelaxations(state, match) {
    const results = [];
    for (const { key, value, label } of relaxationOptions(state)) {
      if (key === 'modelSlugs' && !state.modelSlugs?.length) continue;
      const patch = key === 'modelSlugs' ? { modelSlugs: [] } : { [key]: value };
      const count = match({ ...state, ...patch }).length;
      if (count)
        results.push({
          patch,
          count,
          label: key === 'modelMatch' ? '改为满足任一模型' : `不限${label}`,
        });
    }
    return results;
  }

  function countBy(items, key) {
    const totals = new Map();
    for (const item of items) {
      const slug = item[key];
      totals.set(slug, (totals.get(slug) || 0) + 1);
    }
    return totals;
  }

  // Keep platform scope, purchase status and tool compatibility intact.
  function relaxationOptions(state) {
    return [
      { key: 'budgetCny', value: null, label: '月价格', dimension: 'cost' },
      { key: 'monthlyTokenRange', value: null, label: '月用量', dimension: 'volume' },
      { key: 'modelSlugs', value: null, label: '模型范围', dimension: 'quality' },
      { key: 'modelMatch', value: 'any', label: '同时支持全部所选模型', dimension: 'quality' },
    ].filter(({ key, value }) => state[key] !== undefined && state[key] !== value);
  }

  function filterPlans(plans, state, options) {
    const current = normalizeState(state);
    const opts = options || {};
    const rate = opts.usdToCnyRate;
    if (current.planStatusOnly)
      current.modelSlugs = catalogModelSelection(
        current.modelSlugs,
        current.modelMatch,
        opts.context?.models
      );
    const requiresModelRows = Boolean(current.modelSlugs?.length || current.monthlyTokenRange);
    // Catalog browsing and plan-level conditions do not require model details.
    if (
      opts.context &&
      Array.isArray(opts.context.plans) &&
      (!current.planStatusOnly || requiresModelRows)
    ) {
      const ids = new Set(
        matchingOffers(opts.context, current, opts).map((offer) => offer.plan.slug)
      );
      return (plans || []).filter((plan) => ids.has(plan.slug));
    }
    return (plans || []).filter((plan) => {
      if (current.billingMode !== 'all' && plan.billingMode !== current.billingMode) return false;
      if (!planStatusMatches(plan, current)) return false;
      if (!planSelectionMatches(plan, current)) return false;
      if (
        !modelMatch(plan.supportedModels || plan.modelSlugs, current.modelSlugs, current.modelMatch)
      )
        return false;
      const platform =
        opts.context && opts.context.platformBySlug
          ? opts.context.platformBySlug.get(plan.platformSlug)
          : null;
      if (!current.planStatusOnly && platform && !platformStatusMatches(platform, current))
        return false;
      if (current.harnessApiRequired && EntityData.resolveHarnessApi(platform, plan) !== true)
        return false;
      if (!monthlyPlanMatches(plan, current, opts.context)) return false;
      if (
        plan.billingMode !== 'payg' &&
        !inRange(subscriptionCost(plan, rate, opts.priceBasis), current.budgetCny)
      )
        return false;
      return true;
    });
  }

  function filterPlatforms(platforms, state, options) {
    const current = normalizeState(state);
    const opts = options || {};
    // Platform browsing can match catalog facts without requiring a live offer.
    if (opts.requireMatchingOffer !== false && opts.context && Array.isArray(opts.context.plans)) {
      const ids = new Set(
        matchingOffers(opts.context, current, { ...opts, mainlandModels: false }).map(
          (offer) => offer.platform.slug
        )
      );
      return (platforms || []).filter((platform) => ids.has(platform.slug));
    }
    return (platforms || []).filter((platform) => {
      if (!selectedMatch(platform.slug, current.platformSlugs)) return false;
      if (!platformStatusMatches(platform, current)) return false;
      if (current.mainlandRequired && !isMainlandPlatform(platform)) return false;
      if (opts.context && opts.entityData && current.modelSlugs !== null) {
        const models =
          typeof opts.entityData.platformModels === 'function'
            ? opts.entityData.platformModels(opts.context, platform.slug)
            : [];
        if (!modelMatch(models, current.modelSlugs, current.modelMatch)) return false;
      }
      return true;
    });
  }

  function filterPoints(points, state, options) {
    const ids = new Set(
      matchingOffers(options.context, state, options).flatMap((offer) =>
        offer.rows.map((row) => row.slug)
      )
    );
    return points.filter((point) => ids.has(point.slug));
  }

  function filterFeaturedPoints(points, state, options) {
    // Empty featured lists must not become the ordinary "unrestricted" filter.
    if (!state.platformSlugs?.length || !state.modelSlugs?.length) return [];
    return filterPoints(points, state, options).filter((point) =>
      EntityData.isFeaturedOffer(point, options.context.featuredPlatformSlugs)
    );
  }

  function targetTokens(state) {
    const range = state.monthlyTokenRange;
    return range ? (range.min == null ? range.max : range.min) : null;
  }

  function apiCost(row, state) {
    const amount = targetTokens(state);
    const unit = nullableNumber(row.usage ? row.usage.unitPriceCnyPerM : row.unitPriceCnyPerM);
    return amount === null || unit === null ? null : amount * unit;
  }

  // All eligibility conditions are evaluated on the same plan and model relation.
  // Product matching uses the shared Harness capability for all Agent frameworks;
  // official Codex/Claude subscriptions additionally work in their own tools.
  function toolCompatibility(platform, plan, entry) {
    if (!entry || entry === 'any') return true;
    if (entry === 'program') return plan.billingMode === 'payg';
    const harness = EntityData.resolveHarnessApi(platform, plan);
    if (entry === 'third-party') return harness;
    if (
      (entry === 'codex' && platform.slug === 'codex') ||
      (entry === 'claude-code' && platform.slug === 'claude')
    )
      return true;
    return harness;
  }

  // Whole platforms and individual plans form one selection, then other conditions apply.
  function planSelectionMatches(plan, state) {
    return (
      state.platformSlugs === null ||
      state.platformSlugs.includes(plan.platformSlug) ||
      state.planSlugs.includes(plan.slug)
    );
  }

  function matchingOffers(context, state, options) {
    const s = normalizeState(state),
      opts = options || {};
    const offers = [];
    for (const plan of context.plans) {
      const platform = context.platformBySlug.get(plan.platformSlug);
      if (!platform) continue;
      if (!planStatusMatches(plan, s)) continue;
      if (!planSelectionMatches(plan, s)) continue;
      if (!s.planStatusOnly && !platformStatusMatches(platform, s)) continue;
      if (s.mainlandRequired && !isMainlandPlatform(platform)) continue;
      const supportsHarnessApi = EntityData.resolveHarnessApi(platform, plan);
      const toolSupport = toolCompatibility(platform, plan, s.usageEntry);
      if (toolSupport !== true && !(opts.allowUnconfirmedTool && toolSupport === null)) continue;
      if (s.harnessApiRequired && supportsHarnessApi !== true) continue;
      if (s.billingMode !== 'all' && plan.billingMode !== s.billingMode) continue;
      const cost = subscriptionCost(plan, opts.usdToCnyRate, opts.priceBasis);
      if (
        plan.billingMode !== 'payg' &&
        !inRange(cost, s.budgetCny) &&
        !(opts.allowUnknown && cost === null)
      )
        continue;
      const rows = (context.relationsByPlanSlug.get(plan.slug) || []).filter((row) => {
        const model = context.modelBySlug.get(row.modelSlug);
        if (!model || !selectedMatch(model.slug, s.modelSlugs)) return false;
        if (s.mainlandRequired && opts.mainlandModels !== false && !isMainlandModel(model))
          return false;
        if (plan.billingMode === 'payg')
          return (
            !(s.monthlyTokenRange && s.budgetCny) ||
            inRange(apiCost(row, s), s.budgetCny) ||
            (opts.allowUnknown && apiCost(row, s) === null)
          );
        return (
          !s.monthlyTokenRange ||
          tokenInRange(row.usage && row.usage.monthlyTokenInM, s.monthlyTokenRange) ||
          (opts.allowUnknown &&
            (row.usage?.monthlyTokenInM == null || row.usage.monthlyTokenInM === 'unknown'))
        );
      });
      if (
        !rows.length ||
        (s.modelMatch === 'all' &&
          s.modelSlugs?.length &&
          !s.modelSlugs.every((slug) => rows.some((row) => row.modelSlug === slug)))
      )
        continue;
      offers.push({
        plan,
        platform,
        rows,
        subscriptionCost: cost,
        priceBasis: opts.priceBasis === 'monthly' ? 'monthly' : 'firstMonth',
        supportsHarnessApi,
        toolSupport,
      });
    }
    return offers;
  }

  function validateDefaults(raw, context) {
    const state = normalizeState(raw);
    const errors = [];
    const check = (name, values, map) => {
      if (values === null) return;
      for (const value of values) {
        if (!map.has(value)) errors.push(`${name} 不存在: ${value}`);
      }
    };
    if (!context) return { ok: true, errors, state };
    check('平台', state.platformSlugs, context.platformBySlug || new Map());
    check('模型', state.modelSlugs, context.modelBySlug || new Map());
    return { ok: errors.length === 0, errors, state };
  }

  function selectionLabel(selected, all, label) {
    if (selected === null) return `${label}不限`;
    if (!selected.length) return `${label}不限`;
    if (all && selected.length === all.length) return `${label}全部`;
    return `${label}${selected.length}项`;
  }

  return {
    DEFAULTS,
    STATUS_RANK,
    isMainlandModel,
    isMainlandPlatform,
    arrayOrNull,
    normalizeState,
    cloneState,
    cloneControlState,
    readDefaults,
    createDefaultState,
    createViewPolicy,
    createPricingDefaultState,
    createFeaturedState,
    catalogModelSelection,
    toCny,
    subscriptionCost,
    inRange,
    modelMatch,
    formatMonthlyTokens,
    modelSuggestions,
    countBy,
    singleRelaxations,
    relaxationOptions,
    tokenInRange,
    filterPlans,
    filterPlatforms,
    filterPoints,
    filterFeaturedPoints,
    matchingOffers,
    toolCompatibility,
    targetTokens,
    apiCost,
    validateDefaults,
    selectionLabel,
  };
});
