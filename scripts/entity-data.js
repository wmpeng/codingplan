(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.EntityData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Model metadata owns modality facts; unknown never implies support.

  function collection(documentValue, key, version = 1) {
    if (
      !documentValue ||
      documentValue.schemaVersion !== version ||
      !Array.isArray(documentValue[key])
    ) {
      throw new Error(`${key}.json must contain schemaVersion=${version} and ${key}[]`);
    }
    return documentValue[key];
  }

  const timeRank = row => ({ 峰: 0, 谷: 1 })[row.timeTier] ?? 2;
  function tierOrder(a, b) {
    return timeRank(a) - timeRank(b) || Number(!!a.serviceTier) - Number(!!b.serviceTier);
  }

  function billingPresentation(model, relation) {
    const modelName = model ? model.name : relation.modelSlug;
    const tierLabel = [relation.serviceTier, relation.contextTier, relation.timeTier]
      .filter(Boolean)
      .map((tier) => `[${tier}]`)
      .join(' ');
    return {
      modelName,
      tierLabel,
      relationLabel: [modelName, tierLabel].filter(Boolean).join(' '),
    };
  }

  // A missing plan override inherits; false must never fall through to the platform.
  function resolveHarnessApi(platform, plan) {
    if (typeof plan?.supportsHarnessApi === 'boolean') return plan.supportsHarnessApi;
    return typeof platform?.supportsHarnessApi === 'boolean' ? platform.supportsHarnessApi : null;
  }

  function harnessApiBadge(value, options) {
    const partial = !!options?.partial;
    if (!partial && typeof value !== 'boolean') return '';
    const supported = partial || value === true;
    const label = supported ? '可接入到其他工具' : '不可接入到其他工具';
    const status = supported ? 'true' : 'false';
    const tipText =
      '指通过 API Key 在套餐所属平台自家产品以外的智能体框架中使用模型；具体框架、协议及用途限制以平台说明为准';
    return `<span class="harness-api-badge" data-harness-api="${status}" tabindex="0" title="${tipText}" data-harness-tooltip="${tipText}">${label}</span>`;
  }

  function platformHarnessApiBadge(platform, plans) {
    const value = resolveHarnessApi(platform);
    const values = [
      value,
      ...(plans || [])
        .filter((plan) => plan.platformSlug === platform.slug && plan.planStatus !== 'delisted')
        .map((plan) => resolveHarnessApi(platform, plan)),
    ];
    const partial = values.includes(true) && values.some((value) => value !== true);
    return harnessApiBadge(value, { partial });
  }

  // Inventory is a set of model identities, never a selection of billing rows.
  function supportedModels(context, plans) {
    const models = new Map();
    for (const plan of plans) {
      for (const relation of context.relationsByPlanSlug.get(plan.slug) || []) {
        const model = context.modelBySlug.get(relation.modelSlug);
        if (model && !models.has(model.slug))
          models.set(model.slug, { slug: model.slug, name: model.name });
      }
    }
    return [...models.values()];
  }

  function platformModels(context, platformSlug) {
    // 平台卡片与平台模型筛选覆盖在售订阅和按量 API。
    return supportedModels(
      context,
      context.plans.filter(
        (plan) => plan.platformSlug === platformSlug && plan.planStatus !== 'delisted'
      )
    );
  }

  function buildContext(platformDoc, planDoc, modelDoc) {
    const platforms = collection(platformDoc, 'platforms');
    const catalogue = collection(planDoc, 'plans', 3);
    const plans = [],
      planModels = [];
    for (const { planModels: relations, ...plan } of catalogue) {
      if (!Array.isArray(relations)) throw new Error(`plan ${plan.slug} must contain planModels[]`);
      plans.push(plan);
      for (const relation of relations) {
        if (Object.hasOwn(relation, 'planSlug'))
          throw new Error(
            `nested relation ${relation.slug} must not contain planSlug; inherit the parent plan`
          );
        planModels.push({ ...relation, planSlug: plan.slug });
      }
    }
    const models = collection(modelDoc, 'models');
    const platformBySlug = new Map(platforms.map((item) => [item.slug, item]));
    const planBySlug = new Map(plans.map((item) => [item.slug, item]));
    const modelBySlug = new Map(models.map((item) => [item.slug, item]));
    const relationsByPlanSlug = new Map();
    planModels.forEach((relation) => {
      if (!relationsByPlanSlug.has(relation.planSlug))
        relationsByPlanSlug.set(relation.planSlug, []);
      relationsByPlanSlug.get(relation.planSlug).push(relation);
    });
    return {
      benchmarks: modelDoc.benchmarks || {},
      workload: planDoc.workload,
      platforms,
      plans,
      models,
      planModels,
      platformBySlug,
      planBySlug,
      modelBySlug,
      relationsByPlanSlug,
    };
  }

  function listPlatforms(context) {
    return context.platforms.slice();
  }

  // Picker lists keep catalog order within each status group.
  function delistedPlansLast(a, b) {
    return Number(a.planStatus === 'delisted') - Number(b.planStatus === 'delisted');
  }

  // Subscription selection is an explicit Plan fact; API selection belongs to platforms.
  function isFeaturedOffer(plan, platformSlugs = []) {
    return plan.billingMode === 'payg'
      ? platformSlugs.includes(plan.platformSlug)
      : plan.billingMode === 'subscription' && plan.featured === true;
  }

  function buildPlanCatalog(context) {
    return context.plans.map((plan) => {
      const platform = context.platformBySlug.get(plan.platformSlug);
      const models = supportedModels(context, [plan]);
      return {
        ...plan,
        supportsHarnessApi: resolveHarnessApi(platform, plan),
        platformName: (platform && platform.name) || plan.platformSlug,
        searchPlatform: platform,
        supportedModels: models,
        modelLabels: models.map((model) => model.name),
        monthlyTokenOptions: (context.relationsByPlanSlug.get(plan.slug) || []).map((relation) => ({
          modelSlug: relation.modelSlug,
          value: relation.usage && relation.usage.monthlyTokenInM,
        })),
      };
    });
  }

  function currencyRate(currency, usdToCnyRate) {
    const normalized = String(currency || '')
      .trim()
      .toUpperCase();
    if (['¥', '￥', 'CNY', 'RMB'].includes(normalized)) return 1;
    if (['$', 'USD', 'US$'].includes(normalized)) return usdToCnyRate;
    return null;
  }

  function positiveNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
  }

  function comparisonScores(scores) {
    const output = {};
    for (const [benchmark, value] of Object.entries(scores || {})) {
      if (value === null) {
        output[benchmark] = null;
        continue;
      }
      if (typeof value !== 'object') continue;
      output[benchmark] = {};
      for (const key of [
        'score',
        'scoreExact',
        'configuration',
        'confidenceInterval',
        'confidenceIntervalExact',
        'sourceUrl',
        'publishedAt',
        'confidenceLowerExact',
        'confidenceUpperExact',
      ]) {
        if (value[key] !== undefined) output[benchmark][key] = value[key];
      }
    }
    return output;
  }

  function displayWindows(usage) {
    const monthly = positiveNumber(usage.monthlyTokenInM);
    const weekly =
      usage.weeklyTokenInM === 'unlimited' ? monthly : positiveNumber(usage.weeklyTokenInM);
    const fiveHours =
      usage.fiveHourTokenInM === 'unlimited' ? weekly : positiveNumber(usage.fiveHourTokenInM);
    return { fiveHours, weekly, monthly };
  }

  function buildApiPricingGroups(context, platformSlug) {
    return context.plans
      .filter(
        (plan) =>
          plan.billingMode === 'payg' &&
          plan.platformSlug === platformSlug &&
          plan.planStatus !== 'delisted'
      )
      .map((plan) => {
        const relations = context.relationsByPlanSlug.get(plan.slug) || [];
        const order = new Map();
        for (const { modelSlug } of relations) {
          if (!order.has(modelSlug)) order.set(modelSlug, order.size);
        }
        const rows = [...relations].sort((a, b) =>
          order.get(a.modelSlug) - order.get(b.modelSlug) || tierOrder(a, b)
        ).map((relation) => {
          const model = context.modelBySlug.get(relation.modelSlug);
          const pricing = relation.pricing || null;
          return {
            slug: relation.slug,
            modelSlug: relation.modelSlug,
            ...billingPresentation(model, relation),
            method: relation.method,
            currency: pricing && pricing.currency,
            inputPerM: pricing && pricing.inputPerM,
            ...(pricing && pricing.cacheWritePerM !== undefined
              ? { cacheWritePerM: pricing.cacheWritePerM }
              : {}),
            cachePerM: pricing && pricing.cachePerM,
            outputPerM: pricing && pricing.outputPerM,
            unitPriceCnyPerM: relation.usage && relation.usage.unitPriceCnyPerM,
            note: relation.note,
          };
        });
        return {
          planSlug: plan.slug,
          planName: plan.name,
          supportsHarnessApi: resolveHarnessApi(
            context.platformBySlug.get(plan.platformSlug),
            plan
          ),
          planNote: plan.note || null,
          actionUrl: plan.action || null,
          rows,
        };
      })
      .filter((group) => group.rows.length > 0);
  }

  function displayPriceBasis() {
    return globalThis.CodingPlanDisplaySettings?.getPriceBasis?.() === 'monthly'
      ? 'monthly'
      : 'firstMonth';
  }

  function subscriptionPrice(plan, basis = 'firstMonth') {
    if (plan?.billingMode === 'payg') return null;
    const value = plan?.[basis === 'monthly' ? 'monthlyPrice' : 'firstMonthPrice'];
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
  }

  function comparisonUnitPrice(value, plan, basis = 'monthly') {
    const known = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
    if (basis !== 'firstMonth' || plan?.billingMode === 'payg' || !known(plan?.firstMonthPrice))
      return value;
    if (!known(value) || !known(plan.monthlyPrice)) return null;
    if (plan.monthlyPrice > 0) return (value * plan.firstMonthPrice) / plan.monthlyPrice;
    return plan.firstMonthPrice === 0 ? value : null;
  }

  function contextRange(value) {
    const amount = (n, unit) => Number(n) * (unit === 'M' ? 1e6 : 1e3);
    const edge = /^(≤|>)(\d+(?:\.\d+)?)([KM])$/.exec(value || '');
    if (edge) {
      const n = amount(edge[2], edge[3]);
      return edge[1] === '≤' ? [0, n, null] : [n, Infinity, null];
    }
    const middle = /^(\d+(?:\.\d+)?)([KM])<(输入|上下文)≤(\d+(?:\.\d+)?)([KM])$/.exec(value || '');
    if (!middle) return null;
    const lower = amount(middle[1], middle[2]),
      upper = amount(middle[4], middle[5]);
    return lower < upper ? [lower, upper, middle[3]] : null;
  }

  function sameContextBoundary(left, right) {
    // Treat <N versus ≤N as the same tier when only the endpoint Token differs.
    return (
      left === right ||
      (Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) <= 1)
    );
  }

  function includesContext(reference, requested) {
    if (!reference) return true;
    const outer = contextRange(reference),
      inner = contextRange(requested);
    return !!(
      outer &&
      inner &&
      !(outer[2] && inner[2] && outer[2] !== inner[2]) &&
      (inner[0] >= outer[0] || sameContextBoundary(inner[0], outer[0])) &&
      (inner[1] <= outer[1] || sameContextBoundary(inner[1], outer[1]))
    );
  }

  function sameTierCondition(key, left, right) {
    if (key === 'contextTier' && (left || right)) {
      const a = contextRange(left),
        b = contextRange(right);
      return !!(
        a &&
        b &&
        sameContextBoundary(a[0], b[0]) &&
        sameContextBoundary(a[1], b[1]) &&
        a[2] === b[2]
      );
    }
    const missing = key === 'serviceTier' ? '标准' : null;
    return (left ?? missing) === (right ?? missing);
  }

  function officialReferenceTier(model, relation = {}) {
    const reference = model?.officialPricing;
    const fallback = reference?.tiers?.find((tier) => tier.id === reference.defaultTierId);
    if (!fallback) return null;
    const time = relation.timeTier ?? fallback.timeTier;
    const context = relation.contextTier ?? fallback.contextTier;
    const service = relation.serviceTier ?? fallback.serviceTier ?? '标准';
    let candidates = reference.tiers.filter(
      (tier) =>
        (!tier.timeTier || tier.timeTier === time) &&
        includesContext(tier.contextTier, context) &&
        (tier.serviceTier ?? '标准') === service
    );
    // Prefer explicit matching conditions to wider, otherwise applicable quotes.
    for (const [key, value] of [
      ['timeTier', time],
      ['contextTier', context],
    ]) {
      const exact = candidates.filter((tier) => sameTierCondition(key, tier[key], value));
      if (exact.length) candidates = exact;
    }
    // Array order only resolves options within the same billing conditions (e.g. cache TTL).
    const first = candidates[0];
    if (
      !first ||
      candidates.some((tier) =>
        ['timeTier', 'contextTier', 'serviceTier'].some(
          (key) => !sameTierCondition(key, tier[key], first[key])
        )
      )
    )
      return null;
    return candidates.find((tier) => tier.id === fallback.id) || first;
  }

  function referenceUnitPrice(tier) {
    const price = tier?.unitPriceCnyPerM;
    return typeof price === 'number' && Number.isFinite(price) && price >= 0 ? price : null;
  }

  function officialReferenceUnitPrice(model, relation) {
    return referenceUnitPrice(officialReferenceTier(model, relation));
  }

  function comparisonValueMultiple(point) {
    const reference = point?.officialUnitPriceCnyPerM;
    const price = point?.unitPriceCnyPerM;
    if (
      typeof reference !== 'number' ||
      !Number.isFinite(reference) ||
      reference < 0 ||
      typeof price !== 'number' ||
      !Number.isFinite(price) ||
      price <= 0
    )
      return null;
    const multiple = reference / price;
    return Number.isFinite(multiple) ? multiple : null;
  }

  // 单价口径只调整单价，图表和套餐展示始终读取首月费用。
  function withComparisonPriceBasis(points, context, basis) {
    if (basis !== 'firstMonth') return points;
    return points.map((point) => {
      const plan = context.planBySlug.get(point.planSlug);
      if (
        point.billingMode !== 'subscription' ||
        typeof plan?.firstMonthPrice !== 'number' ||
        !Number.isFinite(plan.firstMonthPrice) ||
        plan.firstMonthPrice < 0
      )
        return point;
      return {
        ...point,
        priceBasis: 'firstMonth',
        unitPriceCnyPerM: comparisonUnitPrice(point.unitPriceCnyPerM, plan, basis),
        unitPriceBasis: 'firstMonth',
        firstMonthPrice: plan.firstMonthPrice,
      };
    });
  }

  function buildComparisonPoints(context, usdToCnyRate, options) {
    const points = [];
    const displayNumber = (value) =>
      options?.includeUnknown && value === 0 ? 0 : positiveNumber(value);
    for (const relation of context.planModels) {
      const plan = context.planBySlug.get(relation.planSlug);
      const model = context.modelBySlug.get(relation.modelSlug);
      if (!plan || !model) continue;
      const platform = context.platformBySlug.get(plan.platformSlug);
      if (!platform) continue;
      const referenceTier = officialReferenceTier(model, relation);
      const usage = relation.usage || {};
      const unit = displayNumber(usage.unitPriceCnyPerM);
      const windows = displayWindows(usage);
      if (options?.includeUnknown) {
        if (usage.monthlyTokenInM === 0) windows.monthly = 0;
        if (usage.weeklyTokenInM === 0) windows.weekly = 0;
        if (usage.fiveHourTokenInM === 0) windows.fiveHours = 0;
      }
      const billingMode = plan.billingMode;
      const fee = displayNumber(plan.firstMonthPrice);
      const regularFee = displayNumber(plan.monthlyPrice);
      const displayCurrency = plan.currency || '¥';
      const rate = currencyRate(displayCurrency, usdToCnyRate);
      const referencePrice = referenceUnitPrice(referenceTier);
      const referenceValue =
        billingMode === 'subscription' && windows.monthly !== null && referencePrice !== null
          ? windows.monthly * referencePrice
          : null;
      const officialMonthlyValueCny =
        Number.isFinite(referenceValue) &&
        Number.isFinite(rate) &&
        rate > 0 &&
        Number.isFinite(referenceValue / rate)
          ? referenceValue
          : null;
      const monthlyFeeCny = fee !== null && rate ? Math.round(fee * rate * 1e6) / 1e6 : null;
      const regularMonthlyFeeCny =
        regularFee !== null && rate ? Math.round(regularFee * rate * 1e6) / 1e6 : null;
      if (
        !options?.includeUnknown &&
        (billingMode === 'payg' ? !unit : !((monthlyFeeCny && windows.monthly) || unit))
      )
        continue;
      points.push({
        slug: relation.slug,
        platformSlug: platform.slug,
        planSlug: plan.slug,
        modelSlug: model.slug,
        timeTier: relation.timeTier ?? null,
        contextTier: relation.contextTier ?? null,
        serviceTier: relation.serviceTier ?? null,
        platformName: platform.name,
        searchPlatform: platform,
        planName: plan.name,
        ...billingPresentation(model, relation),
        multimodal: model.multimodal,
        scores: comparisonScores(model.scores),
        tokenConsumptionRate: displayNumber(model.tokenConsumptionRate),
        officialUnitPriceCnyPerM: referencePrice,
        officialMonthlyValueCny,
        officialMonthlyValue:
          officialMonthlyValueCny === null ? null : officialMonthlyValueCny / rate,
        officialPricingTier: referenceTier || null,
        billingMode,
        featured: plan.featured,
        supportsHarnessApi: resolveHarnessApi(platform, plan),
        planStatus: plan.planStatus,
        actionUrl: plan.action || platform.action || null,
        platformActionUrl: platform.action || null,
        originalMonthlyFee: billingMode === 'subscription' ? fee : undefined,
        regularMonthlyFee: billingMode === 'subscription' ? regularFee : undefined,
        originalCurrency:
          billingMode === 'subscription'
            ? displayCurrency
            : (relation.pricing && relation.pricing.currency) || undefined,
        apiPricing:
          billingMode === 'payg' && relation.pricing
            ? {
                currency: relation.pricing.currency,
                inputPerM: relation.pricing.inputPerM,
                ...(relation.pricing.cacheWritePerM !== undefined
                  ? { cacheWritePerM: relation.pricing.cacheWritePerM }
                  : {}),
                cachePerM: relation.pricing.cachePerM,
                outputPerM: relation.pricing.outputPerM,
              }
            : null,
        monthlyFeeCny: billingMode === 'subscription' ? monthlyFeeCny : undefined,
        regularMonthlyFeeCny: billingMode === 'subscription' ? regularMonthlyFeeCny : undefined,
        ...(billingMode === 'subscription'
          ? {
              fiveHourTokenInM: windows.fiveHours,
              weeklyTokenInM: windows.weekly,
              monthlyTokenInM: windows.monthly,
            }
          : {}),
        unitPriceCnyPerM: unit,
        note: relation.note,
      });
    }
    return withComparisonPriceBasis(points, context, options?.priceBasis);
  }

  function catalogCounts(context) {
    return {
      platforms: context.platforms.filter((platform) => platform.platformStatus !== 'delisted')
        .length,
      plans: context.plans.filter(
        (plan) => plan.billingMode === 'subscription' && plan.planStatus !== 'delisted'
      ).length,
      models: context.models.length,
    };
  }

  function headerSubtitle(context, subtitle) {
    const text = String(subtitle || '').replace(/^\d+\s*大平台\s*/, '');
    if (!context) return text;
    const counts = catalogCounts(context);
    return `${counts.platforms} 大平台 · ${counts.plans} 个在售套餐 · ${counts.models} 个模型<br>${text}`;
  }

  const seriesKey = (model) => model.slug.split('-')[0].replace(/\d+$/, '').toLowerCase();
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

  return {
    seriesKey,
    seriesCatalog,
    supportsImageInput: (model) => model?.modalities?.input?.includes('image') === true,
    resolveHarnessApi,
    harnessApiBadge,
    platformHarnessApiBadge,
    catalogCounts,
    headerSubtitle,
    collection,
    tierOrder,
    billingPresentation,
    supportedModels,
    platformModels,
    buildContext,
    listPlatforms,
    buildPlanCatalog,
    delistedPlansLast,
    isFeaturedOffer,
    buildApiPricingGroups,
    buildComparisonPoints,
    displayPriceBasis,
    subscriptionPrice,
    comparisonUnitPrice,
    officialReferenceTier,
    officialReferenceUnitPrice,
    comparisonValueMultiple,
    withComparisonPriceBasis,
  };
});
