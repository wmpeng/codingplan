(function () {
  const CatalogUI =
    typeof module === 'object' && module.exports
      ? require('./ui-core.js')
      : globalThis.CodingPlanUI;
  const PlatformGuideRegistry =
    typeof module === 'object' && module.exports
      ? require('./platform-pages.js')
      : globalThis.PlatformPages || { getUrl: () => null };
  const PlatformEntityData =
    typeof module === 'object' && module.exports
      ? require('./entity-data.js')
      : globalThis.EntityData;

  function getPlatformGuideUrl(slug) {
    return PlatformGuideRegistry.getUrl(slug);
  }

  function buildPlatformDetailLinkHtml(
    slug,
    { label = '平台介绍 →', className = 'platform-guide-link', ariaLabel = '' } = {}
  ) {
    if (typeof slug !== 'string' || !slug.trim()) return '';
    const id = slug.trim();
    const href = getPlatformGuideUrl(id) || CatalogUI.route('platforms', { platform: id });
    return `<a class="${CatalogUI.escapeHtml(className)}" href="${CatalogUI.escapeHtml(href)}" data-platform-detail="${CatalogUI.escapeHtml(id)}" aria-haspopup="dialog"${ariaLabel ? ` aria-label="${CatalogUI.escapeHtml(ariaLabel)}"` : ''}>${CatalogUI.escapeHtml(label)}</a>`;
  }

  const DIMENSION_KEYS = ['value', 'models', 'stability'];

  function buildPlatformTableLinksHtml(slug, name, action, className) {
    const url = CatalogUI.sanitizeUrl(action, '');
    const label = escapeHtml(name);
    const nameParts = Array.from(String(name ?? ''));
    const tail = nameParts.splice(-2).join('');
    const prefix = escapeHtml(nameParts.join('')).replace(/([a-z])([A-Z])/g, '$1<wbr>$2');
    const linkedName = `${prefix}<span class="platform-table-name-tail">${escapeHtml(tail)}${CatalogUI.externalLinkIcon}</span>`;
    const title = url
      ? `<a class="${className}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${linkedName}</a>`
      : `<strong>${label}</strong>`;
    const href = getPlatformGuideUrl(slug) || CatalogUI.route('platforms', { platform: slug });
    const detail = `<a class="ui-icon-button platform-table-detail" href="${escapeHtml(href)}" data-platform-detail="${escapeHtml(slug)}" aria-haspopup="dialog" aria-label="查看 ${label} 平台详情" title="查看平台详情"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7M3 14v7h7"></path></svg></a>`;
    return `<span class="platform-table-links">${title}${detail}</span>`;
  }

  const PLATFORM_DIMENSION_META = [
    { key: 'value', label: '性价比' },
    { key: 'models', label: '模型' },
    { key: 'stability', label: '可用性' },
  ];

  const PLATFORM_STATUSES = ['open', 'restricted', 'delisted'];
  const PLATFORM_STATUS_LABELS = CatalogUI.statusLabels;

  const escapeHtml = CatalogUI.escapeHtml;
  const formatInlineMarkdown = CatalogUI.formatInlineMarkdown;
  const formatInlineMarkdownPreserveBreaks = CatalogUI.formatInlineMarkdownPreserveBreaks;

  function normalizePlatformStatus(value) {
    if (value === 'limited' || value === 'paused') return 'restricted';
    if (PLATFORM_STATUSES.includes(value)) return value;
    return 'open';
  }

  function platformStatusLabel(value) {
    return PLATFORM_STATUS_LABELS[normalizePlatformStatus(value)] || PLATFORM_STATUS_LABELS.open;
  }

  const PLATFORM_PIN_STORAGE_KEY = 'platformCatalogPinnedIds';
  const PLATFORM_PIN_MAX = 50;

  function normalizePinnedIds(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    for (const item of raw) {
      if (typeof item !== 'string' && typeof item !== 'number') continue;
      const id = String(item).trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  }

  function sanitizePinnedIds(pinnedIds, platforms) {
    const valid = new Set(
      (Array.isArray(platforms) ? platforms : [])
        .map((p) => (p && typeof p.slug === 'string' ? p.slug.trim() : ''))
        .filter(Boolean)
    );
    return normalizePinnedIds(pinnedIds).filter((id) => valid.has(id));
  }

  function isPlatformPinned(platformId, pinnedIds) {
    const id = typeof platformId === 'string' ? platformId.trim() : '';
    if (!id) return false;
    return normalizePinnedIds(pinnedIds).includes(id);
  }

  function togglePinnedId(pinnedIds, platformId, options = {}) {
    const id = typeof platformId === 'string' ? platformId.trim() : String(platformId || '').trim();
    const list = normalizePinnedIds(pinnedIds);
    if (!id) return list;
    const max =
      Number.isFinite(Number(options.max)) && Number(options.max) > 0
        ? Math.floor(Number(options.max))
        : PLATFORM_PIN_MAX;
    const idx = list.indexOf(id);
    if (idx >= 0) {
      return list.filter((_, i) => i !== idx);
    }
    return [id, ...list].slice(0, max);
  }

  function sortPlatformsByPinned(platforms, pinnedIds) {
    return sortItemsByPinned(platforms, pinnedIds, (platform) =>
      platform && typeof platform.slug === 'string' ? platform.slug.trim() : ''
    );
  }

  function sortItemsByPinned(items, pinnedIds, getId) {
    const list = Array.isArray(items) ? items.slice() : [];
    const pinned = normalizePinnedIds(pinnedIds);
    const resolveId =
      typeof getId === 'function'
        ? getId
        : (item) => (item && typeof item.id === 'string' ? item.id.trim() : '');
    if (!pinned.length || !list.length) return list;

    const rank = new Map(pinned.map((id, index) => [id, index]));
    const head = [];
    const tail = [];
    for (const item of list) {
      const id = resolveId(item);
      if (id && rank.has(id)) head.push(item);
      else tail.push(item);
    }
    head.sort((a, b) => rank.get(resolveId(a)) - rank.get(resolveId(b)));
    return head.concat(tail);
  }

  function readPinnedIdsFromStorage(storage, key) {
    const storageKey = key || PLATFORM_PIN_STORAGE_KEY;
    if (!storage || typeof storage.getItem !== 'function') return [];
    try {
      const raw = storage.getItem(storageKey);
      if (raw == null || raw === '') return [];
      return normalizePinnedIds(JSON.parse(raw));
    } catch (_) {
      return [];
    }
  }

  function writePinnedIdsToStorage(storage, pinnedIds, key) {
    const storageKey = key || PLATFORM_PIN_STORAGE_KEY;
    if (!storage || typeof storage.setItem !== 'function') return false;
    try {
      storage.setItem(storageKey, JSON.stringify(normalizePinnedIds(pinnedIds)));
      return true;
    } catch (_) {
      return false;
    }
  }

  function buildPlatformPinButtonHtml({ platformId, pinned, variant } = {}) {
    const id = typeof platformId === 'string' ? platformId.trim() : '';
    if (!id) return '';
    const kind = variant === 'detail' ? 'detail' : 'card';
    return CatalogUI.pinButton({
      pinned: !!pinned,
      className: kind === 'detail' ? 'platform-detail-pin-btn' : 'platform-pin-btn',
      attributes: { 'data-platform-pin': '1', 'data-platform-id': id },
    });
  }

  function collectModelsForVendor(plans, platformSlug) {
    const seen = new Set();
    const models = [];

    for (const plan of plans) {
      if (plan.platformSlug !== platformSlug || plan.planStatus === 'delisted') {
        continue;
      }
      for (const model of plan.modelLabels || []) {
        if (!seen.has(model)) {
          seen.add(model);
          models.push(model);
        }
      }
    }

    return models;
  }

  function dimensionCopy(dim) {
    if (!dim || typeof dim !== 'object') return '';
    const detail = typeof dim.detail === 'string' ? dim.detail.trim() : '';
    if (detail) return detail;
    return typeof dim.reason === 'string' ? dim.reason : '';
  }

  function collectPlansForVendor(plans, platformSlug) {
    if (!Array.isArray(plans) || !platformSlug) return [];
    return plans.filter((p) => p && p.platformSlug === platformSlug);
  }

  function validatePlatformRecords(platforms, plans) {
    const errors = [];
    const platformSlugs = new Set(platforms.map((p) => p.slug));

    const referencedSlugs = [...new Set(plans.map((p) => p.platformSlug))];
    for (const platformSlug of referencedSlugs) {
      if (!platformSlugs.has(platformSlug)) {
        errors.push(`Plan platformSlug "${platformSlug}" has no matching platform`);
      }
    }

    for (const platform of platforms) {
      const prefix = `Platform "${platform.name}"`;

      if (!PLATFORM_STATUSES.includes(platform.platformStatus)) {
        errors.push(`${prefix}: platformStatus must be one of ${PLATFORM_STATUSES.join(', ')}`);
      }

      if (Object.prototype.hasOwnProperty.call(platform, 'summary')) {
        if (typeof platform.summary !== 'string' || platform.summary.trim() === '') {
          errors.push(`${prefix}: summary must be a non-empty string when present`);
        }
      }
      if (Object.prototype.hasOwnProperty.call(platform, 'detail')) {
        if (typeof platform.detail !== 'string' || platform.detail.trim() === '') {
          errors.push(`${prefix}: detail must be a non-empty string when present`);
        }
      }

      for (const key of DIMENSION_KEYS) {
        const dim = platform.dimensions?.[key];
        if (!dim) {
          errors.push(`${prefix}: missing dimension "${key}"`);
          continue;
        }

        const { score, reason } = dim;
        if (score !== null && (!Number.isInteger(score) || score < 1 || score > 5)) {
          errors.push(`${prefix}: dimension "${key}" score must be an integer in [1, 5]`);
        }
        if (typeof reason !== 'string' || reason.trim() === '') {
          errors.push(`${prefix}: dimension "${key}" reason must be a non-empty string`);
        }
        if (Object.prototype.hasOwnProperty.call(dim, 'detail')) {
          if (typeof dim.detail !== 'string' || dim.detail.trim() === '') {
            errors.push(
              `${prefix}: dimension "${key}" detail must be a non-empty string when present`
            );
          }
        }
      }
    }

    return { ok: errors.length === 0, errors };
  }

  const EXTERNAL_LINK_ICON = CatalogUI.externalLinkIcon;

  function buildPlatformCardHtml(platform, plans, options = {}) {
    const sanitizeUrl = options.sanitizeUrl || CatalogUI.sanitizeUrl;
    const supportedModels = Array.isArray(options.supportedModels) ? options.supportedModels : [];
    const hasApiPlan = !!options.hasApiPlan;
    const action = sanitizeUrl(platform.action);
    const name = escapeHtml(platform.name || '');
    const nameHtml = action
      ? `<a class="platform-name-link" href="${escapeHtml(action)}" target="_blank" rel="noopener noreferrer"><span class="platform-name-text">${name}</span>${EXTERNAL_LINK_ICON}</a>`
      : `<span class="platform-name">${name}</span>`;

    const rating = Math.max(0, Math.min(5, Number(platform.rating) || 0));
    const summaryText =
      typeof platform.summary === 'string' && platform.summary.trim()
        ? platform.summary.trim()
        : '';
    const summary = summaryText
      ? `<p class="platform-summary">${formatInlineMarkdownPreserveBreaks(summaryText)}</p>`
      : '';

    const status = normalizePlatformStatus(platform.platformStatus);
    const statusHtml =
      status === 'open'
        ? ''
        : `<span class="platform-rush" data-platform-status="${status}">${escapeHtml(platformStatusLabel(status))}</span>`;
    const apiBadge = hasApiPlan ? `<span class="platform-rush platform-rush--api">按量</span>` : '';

    const dimsHtml = PLATFORM_DIMENSION_META.map(({ key, label }) => {
      const dim = (platform.dimensions && platform.dimensions[key]) || {};
      const score = dim.score == null ? '—' : String(dim.score);
      const scoreHtml =
        score === '—'
          ? `<span class="dim-score">${escapeHtml(score)}</span>`
          : `<span class="dim-score">${escapeHtml(score)}<span class="dim-score-unit">分</span></span>`;
      return `<li data-dim="${escapeHtml(key)}"><div class="dim-meta">${scoreHtml}<span class="dim-label">${escapeHtml(label)}</span></div><span class="dim-reason">${formatInlineMarkdownPreserveBreaks(dim.reason || '')}</span></li>`;
    }).join('');

    const models = supportedModels.length
      ? supportedModels.map((model) => model.name)
      : collectModelsForVendor(plans, platform.slug);
    const modelsHtml = CatalogUI.modelTags(models, {
      maxRows: options.modelMaxRows ?? 2,
      className: 'platform-models',
      ariaLabel: '模型',
      toggleAttribute: 'data-platform-toggle-models',
    });

    const capabilitiesHtml =
      options.showHarnessApi === false
        ? ''
        : `<div class="platform-capabilities">${PlatformEntityData.platformHarnessApiBadge(platform, plans)}</div>`;
    const dimensionsHtml = `<ul class="platform-dimensions">${dimsHtml}</ul>`;
    const detailSections = [dimensionsHtml, capabilitiesHtml].filter(Boolean);
    const discontinuedClass = status === 'delisted' ? ' is-discontinued' : '';
    const platformId = platform && typeof platform.slug === 'string' ? platform.slug.trim() : '';
    const showPin = options.showPin !== false;
    const pinned = showPin ? isPlatformPinned(platformId, options.pinnedIds) : false;
    const pinnedClass = pinned ? ' is-pinned' : '';
    const pinHtml = showPin
      ? buildPlatformPinButtonHtml({
          platformId,
          pinned,
          variant: 'card',
        })
      : '';

    const detailAction =
      options.interactive === false ? '' : ` tabindex="0" role="button" aria-label="${name} 详情"`;
    return `
                <article class="platform-card${discontinuedClass}${pinnedClass}${options.featured ? ' is-featured' : ''}" data-platform-id="${escapeHtml(platformId)}"${detailAction}>
                    <header>
                        <div class="platform-card-heading">
                            ${nameHtml}
                            ${statusHtml}
                            ${apiBadge}
                        </div>
                        <div class="platform-card-aside">
                            ${options.featured ? '<span class="platform-featured-badge">精选</span>' : ''}
                            ${pinHtml}
                            <span class="platform-rating" aria-label="${rating > 0 ? `${rating} 星` : '待评定'}">${rating > 0 ? `★ ${rating.toFixed(1)}` : '待评定'}</span>
                        </div>
                    </header>
                    ${summary}
                    ${detailSections.join('\n                    ')}
                    ${modelsHtml}
                    <div class="platform-card-links">${getPlatformGuideUrl(platformId) ? `<a class="platform-guide-link" href="${escapeHtml(getPlatformGuideUrl(platformId))}">查看详细介绍 →</a>` : ''}<button type="button" class="ui-icon-button ui-icon-button--soft platform-card-hint" aria-label="展开 ${name} 快速查看" title="快速查看" aria-haspopup="dialog">${CatalogUI.expandIcon}</button></div>
                </article>
            `;
  }

  function togglePlatformModels(event) {
    return CatalogUI.toggleModels(event, '[data-platform-toggle-models]');
  }

  // 页面负责状态、排序和埋点；这里只统一卡片内操作与焦点恢复。
  function bindPlatformCardActions(host, { onTogglePin, onOpen }) {
    host.addEventListener('click', (event) => {
      if (togglePlatformModels(event)) return;
      const pinButton = event.target.closest('[data-platform-pin="1"]');
      if (pinButton) {
        const id = pinButton.getAttribute('data-platform-id');
        onTogglePin(id, event);
        // 置顶会重建卡片，需从新 DOM 找回按钮。
        Array.from(host.querySelectorAll('[data-platform-pin="1"]'))
          .find((button) => button.getAttribute('data-platform-id') === id)
          ?.focus({ preventScroll: true });
        return;
      }
      if (event.target.closest('a')) return;
      const card = event.target.closest('.platform-card');
      if (card)
        onOpen(
          card.getAttribute('data-platform-id'),
          event.target.closest('.platform-card-hint') || card
        );
    });
    host.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.target.closest('a,button')) return;
      const card = event.target.closest('.platform-card');
      if (!card) return;
      event.preventDefault();
      onOpen(card.getAttribute('data-platform-id'), card);
    });
  }

  function buildPlanModelListHtml(labels) {
    const models = Array.isArray(labels) ? labels : [];
    const tags = models
      .map((name) => `<span class="model-tag">${escapeHtml(name)}</span>`)
      .join('');
    if (models.length <= 3) return tags;
    return `<details class="home-plan-models"><summary>${escapeHtml(models.slice(0, 2).join('、'))} 等 ${models.length} 个模型</summary><div>${tags}</div></details>`;
  }

  const PlatformCatalog = {
    EXTERNAL_LINK_ICON,
    buildPlanModelListHtml,
    getPlatformGuideUrl,
    buildPlatformDetailLinkHtml,
    buildPlatformTableLinksHtml,
    DIMENSION_KEYS,
    PLATFORM_DIMENSION_META,
    PLATFORM_STATUSES,
    PLATFORM_STATUS_LABELS,
    escapeHtml,
    formatInlineMarkdown,
    formatInlineMarkdownPreserveBreaks,
    normalizePlatformStatus,
    platformStatusLabel,
    PLATFORM_PIN_STORAGE_KEY,
    PLATFORM_PIN_MAX,
    normalizePinnedIds,
    sanitizePinnedIds,
    isPlatformPinned,
    togglePinnedId,
    sortPlatformsByPinned,
    sortItemsByPinned,
    readPinnedIdsFromStorage,
    writePinnedIdsToStorage,
    buildPlatformPinButtonHtml,
    collectModelsForVendor,
    dimensionCopy,
    collectPlansForVendor,
    validatePlatformRecords,
    buildPlatformCardHtml,
    togglePlatformModels,
    bindPlatformCardActions,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlatformCatalog;
  } else {
    globalThis.PlatformCatalog = PlatformCatalog;
  }
})();
