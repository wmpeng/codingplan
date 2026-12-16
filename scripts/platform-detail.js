(function (root, factory) {
  const catalog =
    typeof require === 'function' ? require('./platform-catalog.js') : root.PlatformCatalog;
  const entityData = typeof require === 'function' ? require('./entity-data.js') : root.EntityData;
  const api = factory(
    catalog || {},
    entityData || {},
    root.NumberDisplay || (typeof require === 'function' ? require('./number-display.js') : null)
  );
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PlatformDetail = api;
  }
})(
  typeof globalThis !== 'undefined' ? globalThis : this,
  function (PlatformCatalog, EntityData, Numbers) {
    const UI =
      globalThis.CodingPlanUI || (typeof require === 'function' ? require('./ui-core.js') : null);
    const Notices =
      globalThis.ChangeNotices ||
      (typeof require === 'function' ? require('./change-notices.js') : null);

    const defaultOptions = {
      getPlans: () => [],
      getEntityContext: () => null,
      getConfig: () => null,
      getModelFocus: () => {
        const filters = document.getElementById('toolFilters')?.filterController ||
          globalThis.CodingPlanHomeFilters;
        return filters?.getModelFocus() || {};
      },
      isPlatformPinned: (slug) =>
        PlatformCatalog.readPinnedIdsFromStorage(globalThis.localStorage).includes(slug),
      onTogglePlatformPin: (slug) => {
        const pins = PlatformCatalog.readPinnedIdsFromStorage(globalThis.localStorage);
        PlatformCatalog.writePinnedIdsToStorage(
          globalThis.localStorage,
          PlatformCatalog.togglePinnedId(pins, slug)
        );
      },
      escapeHtml: null,
    };
    let options = { ...defaultOptions };

    let openPlatformId = null;
    let openPlatformRef = null;
    let triggerEl = null;
    let releaseModal = null;
    let modelRows = null;
    let closeBound = false;

    function esc(text) {
      const fn = options.escapeHtml || PlatformCatalog.escapeHtml;
      return typeof fn === 'function' ? fn(text) : String(text == null ? '' : text);
    }

    function dimensionMeta() {
      return (
        PlatformCatalog.PLATFORM_DIMENSION_META || [
          { key: 'value', label: '性价比' },
          { key: 'models', label: '模型' },
          { key: 'stability', label: '可用性' },
        ]
      );
    }

    function copyForDim(dim) {
      if (typeof PlatformCatalog.dimensionCopy === 'function') {
        return PlatformCatalog.dimensionCopy(dim);
      }
      if (!dim || typeof dim !== 'object') return '';
      const detail = typeof dim.detail === 'string' ? dim.detail.trim() : '';
      if (detail) return detail;
      return typeof dim.reason === 'string' ? dim.reason : '';
    }

    function formatMoney(amount, currency) {
      return Numbers.monthlyFee(amount, currency || '¥', null);
    }

    function formatApiPrice(value, currency) {
      return Numbers.unitPrice(value, currency || '¥');
    }

    function currentTokenUnit() {
      const unit = globalThis.CodingPlanDisplaySettings?.getTokenUnit?.();
      return unit === 'B' || unit === 'M' || unit === 'yi' ? unit : 'yi';
    }

    function formatApiPricingUnitPrice(value, tokenUnit) {
      return Numbers.tokenPrice(value, tokenUnit, '—');
    }

    function buildApiPricingSectionHtml(
      groups,
      modelGroups,
      showHarnessApi = true,
      platformSlug = '',
      tokenUnit = currentTokenUnit(),
      focus = {}
    ) {
      const validGroups = Array.isArray(groups)
        ? groups.filter((group) => group && Array.isArray(group.rows) && group.rows.length)
        : [];
      if (!validGroups.length) return '';
      const unitLabel = Numbers.tokenUnit(tokenUnit);
      const pricingHref = platformSlug
        ? UI.route('pricing', { platform: platformSlug, billing: 'payg', ...UI.modelParams(focus.modelSlugs, focus.modelMatch) })
        : '/pricing/';
      const content = validGroups
        .map((group) => {
          const ordered = UI.prioritizeFeaturedModels(
            group.rows.map((row) => ({ slug: row.modelSlug, row })),
            modelGroups
          );
          const rows = ordered
            .map(({ row }) => {
              const prices = [
                ['输入', formatApiPrice(row.inputPerM, row.currency)],
                ...(row.cacheWritePerM === undefined
                  ? []
                  : [['缓存写入', formatApiPrice(row.cacheWritePerM, row.currency)]]),
                [
                  row.cacheWritePerM === undefined ? '缓存' : '缓存读取',
                  formatApiPrice(row.cachePerM, row.currency),
                ],
                ['输出', formatApiPrice(row.outputPerM, row.currency)],
                [
                  `综合单价（/${unitLabel}）`,
                  formatApiPricingUnitPrice(row.unitPriceCnyPerM, tokenUnit),
                ],
              ]
                .map(
                  ([label, text]) =>
                    `<div class="platform-detail-api-price"><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>`
                )
                .join('');
              return (
                `<li class="platform-detail-api-item">` +
                `<div class="platform-detail-api-model">` +
                `<span class="platform-detail-api-model-name">${esc(row.modelName)}</span>` +
                (row.tierLabel
                  ? `<span class="platform-detail-api-tier">${esc(row.tierLabel)}</span>`
                  : '') +
                `</div><dl class="platform-detail-api-prices">${prices}</dl>` +
                (row.note ? `<p class="platform-detail-api-model-note">${esc(row.note)}</p>` : '') +
                `</li>`
              );
            })
            .join('');
          const note = group.planNote
            ? `<p class="platform-detail-api-note">${esc(group.planNote)}</p>`
            : '';
          return (
            `<div class="platform-detail-api-group">` +
            (validGroups.length > 1 ? `<h4>${esc(group.planName)}</h4>` : '') +
            (showHarnessApi ? EntityData.harnessApiBadge(group.supportsHarnessApi) : '') +
            `<ul class="platform-detail-api-list" role="list" aria-label="${esc(group.planName || '按量 API')}模型报价">${rows}</ul>${note}</div>`
          );
        })
        .join('');
      return (
        `<section class="platform-detail-section" data-section="api-pricing" aria-labelledby="platformDetailApiPricingHeading">` +
        `<h3 id="platformDetailApiPricingHeading" class="platform-detail-section-title">按量 API 定价</h3>` +
        `<p class="platform-detail-api-unit">原价：每百万 Token；综合单价按站点统一工作负载及当前单位（${esc(unitLabel)} Token）计算</p>` +
        content +
        `<a class="tool-button platform-detail-api-link" href="${esc(pricingHref)}">在价格与额度中查看 →</a>` +
        `</section>`
      );
    }

    function convertedCnyHint(amount, currency, usdToCnyRate) {
      const normalized = String(currency || '')
        .trim()
        .toUpperCase();
      if (!['$', 'USD', 'US$'].includes(normalized)) return '';
      const rate = Number(usdToCnyRate);
      if (!Number.isFinite(rate) || rate <= 0) return '';
      return `（约 ${formatMoney(amount * rate, '¥')}）`;
    }

    function formatPlanPriceHtml(plan, usdToCnyRate) {
      const monthly = Numbers.finite(plan && plan.monthlyPrice);
      const first = Numbers.finite(plan && plan.firstMonthPrice);
      const currency = plan && plan.currency;
      if (first !== null && monthly !== null && first !== monthly) {
        const firstText = `${formatMoney(first, currency)}${convertedCnyHint(first, currency, usdToCnyRate)}`;
        const monthlyText = formatMoney(monthly, currency);
        return (
          `<span class="platform-detail-price-main">首月 ${esc(firstText)}</span>` +
          `<span class="platform-detail-price-sep" aria-hidden="true"> · </span>` +
          `<span class="platform-detail-price-first">常规 ${esc(monthlyText)}</span>`
        );
      }
      const primary = first !== null ? first : monthly;
      if (primary === null) return '-';
      const primaryText = `${formatMoney(primary, currency)}${convertedCnyHint(primary, currency, usdToCnyRate)}`;
      return `<span class="platform-detail-price-main">${esc(primaryText)}</span>`;
    }

    function formatCountShort(n) {
      const num = Number(n);
      if (!Number.isFinite(num) || num <= 0) return null;
      if (num >= 10000) {
        const wan = num / 10000;
        const text = Numbers.tokens(wan);
        return `${text}万`;
      }
      return Numbers.tokens(num);
    }

    function formatPlanQuota(plan) {
      if (!plan) return '';

      if (
        typeof plan.requestQuota?.monthly === 'number' &&
        Number.isFinite(plan.requestQuota?.monthly)
      ) {
        const short = formatCountShort(plan.requestQuota?.monthly);
        return short ? `${short}次/月` : '';
      }
      if (
        typeof plan.requestQuota?.weekly === 'number' &&
        Number.isFinite(plan.requestQuota?.weekly)
      ) {
        const short = formatCountShort(plan.requestQuota?.weekly);
        return short ? `${short}次/周` : '';
      }
      if (
        typeof plan.requestQuota?.fiveHours === 'number' &&
        Number.isFinite(plan.requestQuota?.fiveHours)
      ) {
        const short = formatCountShort(plan.requestQuota?.fiveHours);
        return short ? `${short}次/5h` : '';
      }
      return '';
    }

    function activePlansOnly(plans) {
      if (!Array.isArray(plans)) return [];
      return plans.filter((plan) => plan && plan.planStatus !== 'delisted');
    }

    function platformCompareLink(platform, plans, focus = {}, primary = false, currentIds = null) {
      const ids = plans
        .filter((p) => p.platformSlug === platform.slug && p.planStatus !== 'delisted' && p.billingMode !== 'payg')
        .map((p) => p.slug);
      if (ids.length < 2) return '';
      const href = UI.route('plans/compare', {
        plans: ids.join(','),
        ...UI.modelParams(focus.modelSlugs, focus.modelMatch),
      });
      const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="7" height="14" rx="1.5"/><rect x="14" y="5" width="7" height="14" rx="1.5"/><path d="M6 9h1m10 0h1M6 13h1m10 0h1"/></svg>';
      if (currentIds?.length === ids.length && ids.every((id) => currentIds.includes(id))) return '';
      const label = currentIds ? '<span>对比</span>全部' : '对比';
      return `<a class="plan-tier-link${primary ? ' tool-button primary' : ''}" href="${esc(href)}" aria-label="对比 ${esc(platform.name)} 的 ${ids.length} 档套餐">${icon}${label} ${ids.length} 档</a>`;
    }

    function buildModelTagsHtml(labels, ariaLabel, highlightCount) {
      return UI.modelTags(labels, { maxRows: 2, className: 'platform-detail-models', ariaLabel, highlightCount });
    }

    function buildModelsSectionHtml(labels, highlightCount) {
      const tags = buildModelTagsHtml(labels, '平台支持模型', highlightCount);
      if (!tags) return '';
      return (
        `<section class="platform-detail-section" data-section="models" aria-labelledby="platformDetailModelsHeading">` +
        `<h3 id="platformDetailModelsHeading" class="platform-detail-section-title">支持模型</h3>` +
        tags +
        `</section>`
      );
    }

    function formatPlanTokenSummary(plan, relations, tokenUnit) {
      if (!relations.length) return '';
      const summary = Numbers.quotaRange(relations.map(r => r.usage?.monthlyTokenInM), tokenUnit);
      return summary === '未知' && formatPlanQuota(plan) ? '' : '月额度 ' + summary;
    }

    function planTokenQuota(plan, context, unit, selected = []) {
      const all = context?.relationsByPlanSlug?.get(plan.slug) || [];
      if (!selected.length) return { summary: formatPlanTokenSummary(plan, all, unit), detail: '' };
      const groups = selected.map((slug) => ({
        name: context.modelBySlug.get(slug)?.name || slug,
        rows: all.filter((row) => row.modelSlug === slug).sort(EntityData.tierOrder),
      }));
      const matched = groups.flatMap((group) => group.rows);
      if (!matched.length) return { summary: '不支持所选模型', detail: '' };
      const expanded = selected.length === 2 || selected.length === 3;
      const summary = expanded ? '' : formatPlanTokenSummary(plan, matched, unit) || '月额度 未知';
      if (selected.length === 1 && matched.length === 1) return { summary, detail: '' };
      const lines = groups.map(({ name, rows }) => {
        const values = rows.map((row) => {
          const { tierLabel } = EntityData.billingPresentation(null, row);
          const amount = row.usage?.monthlyTokenInM;
          const suffix = Numbers.finite(amount) === null ? '' : ' ' + Numbers.tokenUnit(unit);
          return `<span>${esc(tierLabel)} <b>${esc(Numbers.tokenAmount(amount, unit, '未知') + suffix)}</b></span>`;
        });
        return `<div><strong>${esc(name)}</strong><div>${values.join('') || '不支持'}</div></div>`;
      }).join('');
      const list = `<div class="platform-quota-lines">${lines}</div>`;
      const detail = expanded ? list :
        `<details class="platform-quota-details"><summary>查看额度明细</summary>${list}</details>`;
      return { summary, detail };
    }

    function buildPlansSectionHtml(
      plans,
      platform,
      entityContext,
      showHarnessApi = true,
      { usdToCnyRate = null, tokenUnit = currentTokenUnit(), focus = {} } = {}
    ) {
      const active = activePlansOnly(plans);
      if (active.length === 0) return '';

      const selected = entityContext && focus.modelSlugs || [];
      const rows = active
        .map((plan) => {
          const planName = esc(plan && plan.name);
          const rating = Math.max(0, Math.min(5, Number(plan && plan.rating) || 0));
          const stars = rating > 0 ? `★ ${rating.toFixed(1)}` : '';
          const ratingHtml = stars
            ? `<span class="platform-detail-plan-rating" aria-label="${rating} 星">${stars}</span>`
            : '';
          const harnessHtml = showHarnessApi
            ? EntityData.harnessApiBadge(EntityData.resolveHarnessApi(platform, plan))
            : '';
          const ordered = entityContext && UI.orderedModels(
            EntityData.supportedModels(entityContext, [plan]), entityContext, focus.modelSlugs
          );
          const modelsHtml = buildModelTagsHtml(
            ordered ? ordered.models.map((model) => model.name) : plan.modelLabels,
            `${plan.name} 支持模型`,
            ordered?.highlightCount
          );
          const { summary: tokenSummary, detail } = planTokenQuota(plan, entityContext, tokenUnit, selected);
          const requestSummary = formatPlanQuota(plan);
          const quota = [tokenSummary, requestSummary].filter(Boolean).join(' · ');
          const quotaHtml = quota
            ? `<div class="platform-detail-plan-quota">${esc(quota)}</div>`
            : '';
          const priceHtml = formatPlanPriceHtml(plan, usdToCnyRate);
          return (
            `<div class="platform-detail-plan-item">` +
            `<div class="platform-detail-plan-main">` +
            `<div class="platform-detail-plan-title-row">` +
            `<span class="platform-detail-plan-name">${planName}</span>` +
            ratingHtml +
            `</div>` +
            harnessHtml +
            modelsHtml +
            `</div>` +
            `<div class="platform-detail-plan-side">` +
            `<div class="platform-detail-plan-price">${priceHtml}</div>` +
            quotaHtml +
            `</div>` + detail +
            `</div>`
          );
        })
        .join('');

      const pricingHref = platform?.slug
        ? UI.route('pricing', { platform: platform.slug, ...UI.modelParams(focus.modelSlugs, focus.modelMatch) })
        : '/pricing/';
      const compare = platformCompareLink(platform, active, focus, true);
      const scope = selected.length === 1
        ? entityContext.modelBySlug.get(selected[0])?.name || selected[0]
        : '已选 ' + selected.length + ' 个模型';
      const heading =
        '<h3 id="platformDetailPlansHeading" class="platform-detail-section-title">套餐</h3>';
      return (
        `<section class="platform-detail-section" data-section="plans" aria-labelledby="platformDetailPlansHeading">` +
        (compare ? `<div class="plan-tier-heading">${heading}${compare}</div>` : heading) +
        (selected.length ? `<p class="platform-quota-scope">${esc(scope)} · 参考月额度${selected.length > 1 ? '（单独估算，不相加）' : ''}</p>` : '') +
        `<div class="platform-detail-plans-list" aria-label="在售套餐">` +
        rows +
        `</div>` +
        `<div class="platform-detail-actions">` +
        `<button type="button" class="platform-detail-jump-plans" data-jump-plans="1">在套餐页面查看 →</button>` +
        `<a class="platform-detail-jump-pricing" href="${esc(pricingHref)}">在价格与额度查看 →</a>` +
        `</div>` +
        `</section>`
      );
    }

    function buildDetailBodyHtml(platform, ctx) {
      const context = ctx || {};

      const name = esc(platform && platform.name);
      const rating = Math.max(0, Math.min(5, Number(platform && platform.rating) || 0));
      const stars = `★ ${rating.toFixed(1)}`;
      const status =
        typeof PlatformCatalog.normalizePlatformStatus === 'function'
          ? PlatformCatalog.normalizePlatformStatus(platform && platform.platformStatus)
          : (platform && platform.platformStatus) || 'open';
      const statusLabel =
        typeof PlatformCatalog.platformStatusLabel === 'function'
          ? PlatformCatalog.platformStatusLabel(status)
          : status;
      const statusHtml =
        status === 'open'
          ? ''
          : `<span class="platform-detail-rush" data-platform-status="${esc(status)}">${esc(statusLabel)}</span>`;
      const discontinued = status === 'delisted';
      const actionUrl = platform.action;
      const actionLink = actionUrl
        ? `<a class="platform-detail-action" href="${esc(actionUrl)}" target="_blank">去官网 ${PlatformCatalog.EXTERNAL_LINK_ICON}</a>`
        : '';
      const platformId = platform && typeof platform.slug === 'string' ? platform.slug.trim() : '';
      const pinned =
        typeof context.isPinned === 'boolean'
          ? context.isPinned
          : typeof options.isPlatformPinned === 'function'
            ? !!options.isPlatformPinned(platformId)
            : false;
      const pinHtml =
        typeof PlatformCatalog.buildPlatformPinButtonHtml === 'function'
          ? PlatformCatalog.buildPlatformPinButtonHtml({
              platformId,
              pinned,
              variant: 'detail',
            })
          : '';

      const rawPlans = Array.isArray(context.plans) ? context.plans : [];
      const vendorPlans =
        typeof PlatformCatalog.collectPlansForVendor === 'function'
          ? PlatformCatalog.collectPlansForVendor(rawPlans, platform && platform.slug)
          : rawPlans.filter((p) => p && p.platformSlug === (platform && platform.slug));
      // Catalog plans contain resolved capabilities; only raw plans retain override provenance.
      const capabilityPlans =
        context.entityContext?.plans.filter((plan) => plan.platformSlug === platformId) ||
        vendorPlans;
      const showPlanHarnessApi = activePlansOnly(capabilityPlans).some(
        (plan) => typeof plan.supportsHarnessApi === 'boolean'
      );
      const focus = context.focus || {};
      const ordered = context.entityContext && UI.orderedModels(
        EntityData.platformModels(context.entityContext, platformId), context.entityContext, focus.modelSlugs
      );
      const modelLabels = ordered
        ? ordered.models.map((model) => model.name)
        : PlatformCatalog.collectModelsForVendor(vendorPlans, platformId);

      const dims = dimensionMeta()
        .map(({ key, label }) => {
          const dim = (platform && platform.dimensions && platform.dimensions[key]) || {};
          const score = dim.score == null ? '—' : String(dim.score);
          const scoreHtml =
            score === '—'
              ? `<span class="platform-detail-dim-score">${esc(score)}</span>`
              : `<span class="platform-detail-dim-score">${esc(score)}<span class="platform-detail-dim-score-unit">分</span></span>`;
          const copy = copyForDim(dim);
          const copyHtml =
            typeof PlatformCatalog.formatInlineMarkdownPreserveBreaks === 'function'
              ? PlatformCatalog.formatInlineMarkdownPreserveBreaks(copy)
              : esc(copy);
          return (
            `<li class="platform-detail-dim" data-dim="${esc(key)}">` +
            scoreHtml +
            `<div class="platform-detail-dim-main">` +
            `<span class="platform-detail-dim-label">${esc(label)}</span>` +
            `<p class="platform-detail-dim-copy">${copyHtml}</p>` +
            `</div>` +
            `</li>`
          );
        })
        .join('');

      const overviewDetail =
        typeof platform.detail === 'string' && platform.detail.trim() ? platform.detail.trim() : '';
      const overviewSummary =
        typeof platform.summary === 'string' && platform.summary.trim()
          ? platform.summary.trim()
          : '';
      const overviewCopy = overviewDetail || overviewSummary;
      const overviewCopyHtml =
        typeof PlatformCatalog.formatInlineMarkdownPreserveBreaks === 'function'
          ? PlatformCatalog.formatInlineMarkdownPreserveBreaks(overviewCopy)
          : esc(overviewCopy);
      const overviewHtml = overviewCopy
        ? `<section class="platform-detail-section" data-section="overview">` +
          `<p class="platform-detail-overview">${overviewCopyHtml}</p>` +
          `</section>`
        : '';
      const featured = context.entityContext?.featuredPlatformSlugs?.includes(platformId);
      const titleHtml = actionUrl
        ? `<a class="platform-detail-name-link" href="${esc(actionUrl)}" target="_blank"><span class="platform-name-text">${name}</span>${PlatformCatalog.EXTERNAL_LINK_ICON}</a>`
        : name;

      return (
        `<header class="platform-detail-header${discontinued ? ' is-discontinued' : ''}">` +
        `<div class="platform-detail-title-row">` +
        `<div class="platform-detail-heading"><h2 id="platformDetailTitle" class="platform-detail-title">${titleHtml}</h2>` +
        (Notices?.platformInfo(context.entityContext?.changes, platformId) || '') +
        `</div>` +
        pinHtml +
        `</div>` +
        `<div class="platform-detail-secondary">` +
        `<div class="platform-detail-meta">` +
        (featured ? '<span class="platform-featured-badge">精选</span>' : '') +
        `<span class="platform-rating platform-detail-rating" aria-label="${rating > 0 ? `${rating} 星` : '待评定'}">${rating > 0 ? stars : '待评定'}</span>` +
        statusHtml +
        EntityData.platformHarnessApiBadge(platform, rawPlans) +
        `</div><div class="platform-detail-links">` +
        actionLink +
        (PlatformCatalog.getPlatformGuideUrl(platformId)
          ? `<a class="platform-guide-link" href="${esc(PlatformCatalog.getPlatformGuideUrl(platformId))}">查看完整介绍 →</a>`
          : '') +
        `</div></div>` +
        `</header>` +
        overviewHtml +
        `<section class="platform-detail-section" data-section="dimensions" aria-label="平台评价">` +
        `<ul class="platform-detail-dimensions">${dims}</ul>` +
        `</section>` +
        buildModelsSectionHtml(modelLabels, ordered?.highlightCount) +
        buildApiPricingSectionHtml(
          context.apiPricingGroups,
          context.entityContext?.modelGroups,
          showPlanHarnessApi,
          platformId,
          context.tokenUnit || currentTokenUnit(),
          focus
        ) +
        buildPlansSectionHtml(vendorPlans, platform, context.entityContext, showPlanHarnessApi, {
          focus,
          usdToCnyRate: context.usdToCnyRate,
          tokenUnit: context.tokenUnit || currentTokenUnit(),
        })
      );
    }

    function overlayEl() {
      return typeof document !== 'undefined'
        ? document.getElementById('platformDetailOverlay')
        : null;
    }

    function bodyEl() {
      return typeof document !== 'undefined' ? document.getElementById('platformDetailBody') : null;
    }

    function ensureOverlay() {
      if (typeof document === 'undefined' || overlayEl()) return;
      document.body.insertAdjacentHTML(
        'beforeend',
        '<div id="platformDetailOverlay" class="platform-detail-overlay" hidden><div class="platform-detail-backdrop" data-platform-detail-close="1"></div><div class="platform-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="platformDetailTitle" tabindex="-1"><button type="button" class="platform-detail-close" id="platformDetailClose" aria-label="收起快速查看">收起</button><div id="platformDetailBody"></div></div></div>'
      );
    }

    function closeBtnEl() {
      return typeof document !== 'undefined'
        ? document.getElementById('platformDetailClose')
        : null;
    }

    function syncPinUi() {
      if (!openPlatformId) return;
      const body = bodyEl();
      if (!body) return;
      const btn = body.querySelector('[data-platform-pin="1"]');
      if (!btn) return;
      const pinned =
        typeof options.isPlatformPinned === 'function'
          ? !!options.isPlatformPinned(openPlatformId)
          : false;
      const label = pinned ? '取消置顶' : '置顶';
      btn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      btn.classList.toggle('is-pinned', pinned);
      if (typeof PlatformCatalog.buildPlatformPinButtonHtml === 'function') {
        const fresh = PlatformCatalog.buildPlatformPinButtonHtml({
          platformId: openPlatformId,
          pinned,
          variant: 'detail',
        });
        if (fresh) {
          const tmp = document.createElement('div');
          tmp.innerHTML = fresh;
          const next = tmp.firstElementChild;
          if (next) btn.replaceWith(next);
        }
      }
    }

    function onOverlayClick(event) {
      const target = event.target;
      if (!target || !target.getAttribute) return;
      if (UI.toggleModels(event)) return;
      if (target.getAttribute('data-platform-detail-close') === '1') {
        close();
        return;
      }
      const pinBtn = target.closest && target.closest('[data-platform-pin="1"]');
      if (pinBtn) {
        event.preventDefault();
        event.stopPropagation();
        const id = (pinBtn.getAttribute('data-platform-id') || openPlatformId || '').trim();
        if (id && typeof options.onTogglePlatformPin === 'function') {
          options.onTogglePlatformPin(id);
        }
        syncPinUi();
        return;
      }
      if (target.closest && target.closest('[data-jump-plans="1"]')) {
        const focus = options.getModelFocus();
        const target = UI.route('plans', {
          platform: openPlatformId,
          ...UI.modelParams(focus.modelSlugs, focus.modelMatch),
        });
        close();
        globalThis.location.href = target;
      }
    }

    function bindChromeOnce() {
      if (typeof document === 'undefined') return;
      if (!closeBound) {
        const overlay = overlayEl();
        if (!overlay) return;
        const closeBtn = closeBtnEl();
        overlay.addEventListener('click', onOverlayClick);
        if (closeBtn) {
          closeBtn.innerHTML = UI.collapseIcon;
          closeBtn.classList.add('ui-icon-button', 'ui-icon-button--soft');
          closeBtn.addEventListener('click', () => close());
        }
        PlatformCatalog.subscribePins(syncPinUi);
        closeBound = true;
      }
    }

    function init(userOptions) {
      options = {
        ...defaultOptions,
        ...(userOptions || {}),
      };
      bindChromeOnce();
    }

    function bindLinks(host, context) {
      host.addEventListener('click', (event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        const link = event.target.closest('a[data-platform-detail]');
        if (!link || !host.contains(link)) return;
        const platform = context.platformBySlug.get(link.dataset.platformDetail);
        if (!platform) return;
        event.preventDefault();
        open(platform, { triggerEl: link });
      });
    }

    function isOpen() {
      return openPlatformId != null;
    }

    function getOpenPlatformId() {
      return openPlatformId;
    }

    function close() {
      modelRows?.disconnect();
      modelRows = null;
      const overlay = overlayEl();
      if (overlay) {
        overlay.hidden = true;
        overlay.classList.remove('is-open');
      }
      releaseModal?.();
      releaseModal = null;
      openPlatformId = null;
      openPlatformRef = null;
      triggerEl = null;
    }

    function renderOpenBody(platform) {
      const plans = typeof options.getPlans === 'function' ? options.getPlans() || [] : [];
      const entityContext =
        typeof options.getEntityContext === 'function' ? options.getEntityContext() : null;
      const config =
        (typeof options.getConfig === 'function' ? options.getConfig() : null) ||
        globalThis.appConfig;
      const apiPricingGroups =
        entityContext && typeof EntityData.buildApiPricingGroups === 'function'
          ? EntityData.buildApiPricingGroups(entityContext, platform && platform.slug)
          : [];
      return buildDetailBodyHtml(platform, {
        focus: options.getModelFocus(),
        plans,
        entityContext,
        apiPricingGroups,
        usdToCnyRate: config?.usdToCnyRate,
        tokenUnit: currentTokenUnit(),
        isPinned:
          typeof options.isPlatformPinned === 'function'
            ? !!options.isPlatformPinned(platform && platform.slug)
            : false,
      });
    }

    function open(platform, openOpts) {
      if (!platform) return;
      const opts = openOpts || {};
      if (isOpen()) close();

      ensureOverlay();
      bindChromeOnce();

      const body = bodyEl();
      const overlay = overlayEl();
      if (!body || !overlay) return;

      body.innerHTML = renderOpenBody(platform);
      overlay.hidden = false;
      overlay.classList.add('is-open');
      body.scrollTop = 0;

      openPlatformId = platform.slug || null;
      openPlatformRef = platform;
      triggerEl = opts.triggerEl || null;

      releaseModal = globalThis.CodingPlanDialogs.activate(overlay, {
        trigger: triggerEl,
        initialFocus: closeBtnEl(),
        onClose: close,
      });

      modelRows = UI.observeModelTagRows(body);
      globalThis.CodingPlanAnalytics?.catalogAction('open_detail', {
        type: 'platform',
        slug: platform.slug,
      });
    }

    if (typeof globalThis.addEventListener === 'function') {
      globalThis.addEventListener('codingplan:token-unit-changed', () => {
        if (!isOpen() || !openPlatformRef) return;
        const body = bodyEl();
        if (!body) return;
        modelRows?.disconnect();
        body.innerHTML = renderOpenBody(openPlatformRef);
        modelRows = UI.observeModelTagRows(body);
      });
    }

    return {
      init,
      bindLinks,
      open,
      close,
      isOpen,
      getOpenPlatformId,
      syncPinUi,
      platformCompareLink,
      buildApiPricingSectionHtml,
      buildDetailBodyHtml,
    };
  }
);
