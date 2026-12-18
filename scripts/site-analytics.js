(function (root) {
  'use strict';
  const names = new Set([
    'outbound_click',
    'filter_results',
    'search_intent',
    'model_suggestion',
    'pin_toggle',
    'display_settings',
    'image_export',
    'plan_compare',
    'model_compare',
    'guide_entry',
    'tool_entry',
    'tool_status',
    'purchase_guide',
    'catalog_action',
  ]);
  function track(name, properties = {}) {
    try {
      if (names.has(name))
        root.dispatchEvent(
          new CustomEvent('codingplan:analytics', { detail: { name, properties } })
        );
    } catch {}
  }
  function area(element) {
    for (const [selector, name] of [
      ['#platformDetailOverlay', 'platform_detail'],
      ['[data-preset-id]', 'featured_table'],
      ['#purchaseGuideResults, .offer-overlay', 'recommendations'],
      ['.usage-data-card', 'price_details'],
      ['.pc-board', 'plan_compare'],
      ['#plansPage', 'plan_directory'],
      ['#platformHubApp', 'platform_directory'],
      ['#modelDirectory', 'model_directory'],
      ['.guide-actions', 'platform_guide'],
      ['#featuredPlatforms', 'featured_platforms'],
      ['.recommended-plans', 'recommended_plans'],
    ])
      if (element.closest(selector)) return name;
    return 'page';
  }
  const recorded = new Map();
  function trackOnce(name, key, properties) {
    const id = name + ':' + key;
    if (recorded.has(id)) return;
    recorded.set(id, { name, properties });
    track(name, properties);
  }
  function guideDestination(link) {
    if (!link.closest('.guide-actions')) return '';
    const url = new URL(link.href, root.location.href);
    if (url.origin !== root.location.origin) return '';
    return (
      {
        '/pricing': 'pricing',
        '/plans': 'plans',
        '/plans/compare': 'plan_compare',
      }[url.pathname.replace(/\/$/, '')] || ''
    );
  }
  function guideEntry(destination, action) {
    trackOnce('guide_entry', destination + ':' + action, { destination, action });
  }
  // 同一位置的多行链接共享分母；只上报受控枚举，不传型号、URL、预算或搜索词。
  const toolEntries = new Set([
    'score/selection', 'score/platforms', 'plans/compare', 'plans/plans',
    'models/models', 'models/picker', 'model_row/pricing', 'picker_option/pricing',
    'footer/featured', 'plans_compare/compare', 'plans_expand/plans', 'plans_back/plans',
    'plans_price/pricing', 'pricing_source/locate', 'plans_toolbar/compare', 'platform_row/compare',
  ]);
  function toolEntryKey(el) {
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return '';
    if (el.hasAttribute('data-guide-position')) {
      const key = el.dataset.guidePosition + '/' + el.dataset.guideDestination;
      if (/^(plan_quota|pricing_method)\/quota_(bytedance-ark|google-ai|qoder-cn|workbuddy)$/.test(key)) return key;
      return toolEntries.has(key) ? key : '';
    }
    if (!el.closest('#plansPage[data-mounted="1"]')) return '';
    if (el.matches('[data-plan-compare]')) return 'plans_toolbar/compare';
    return el.matches('.plan-tier-link') ? 'platform_row/compare' : '';
  }
  function toolEntry(key, action) {
    const [position, destination] = key.split('/');
    trackOnce('tool_entry', key + ':' + action, { position, destination, action });
  }
  function observeToolEntries() {
    const doc = root.document;
    if (!root.IntersectionObserver || !doc?.querySelector(
      '[data-guide-version], #plansPage, #pricingPage'
    )) return;
    const selector = '[data-guide-position], #plansPage [data-plan-compare], #plansPage .plan-tier-link';
    const watching = new Map();
    const observer = new root.IntersectionObserver((entries) => {
      for (const entry of entries) {
        const key = watching.get(entry.target);
        if (!key || !entry.isIntersecting || entry.intersectionRatio < 0.5 ||
            !entry.intersectionRect.width || !entry.intersectionRect.height ||
            !entry.target.isConnected || toolEntryKey(entry.target) !== key) continue;
        toolEntry(key, 'impression');
        for (const [el, name] of watching) {
          if (name !== key) continue;
          observer.unobserve(el);
          watching.delete(el);
        }
      }
    }, { threshold: 0.5 });
    // 目录会替换结果行、原地更改按钮用途，选择器的弹层则挂在 body 下。
    let frame;
    function sync() {
      frame = null;
      for (const [el, key] of watching) {
        if (el.isConnected && toolEntryKey(el) === key) continue;
        observer.unobserve(el);
        watching.delete(el);
      }
      for (const el of doc.querySelectorAll(selector)) {
        const key = toolEntryKey(el);
        if (!key || watching.has(el) || recorded.has('tool_entry:' + key + ':impression')) continue;
        watching.set(el, key);
        observer.observe(el);
      }
    }
    sync();
    if (root.MutationObserver) new root.MutationObserver((changes) => {
      if (frame || !changes.some((change) => change.type === 'attributes' ||
          [...change.addedNodes, ...change.removedNodes].some((el) =>
            el.nodeType === 1 && (watching.has(el) || el.matches(selector) || el.querySelector(selector))
          ))) return;
      frame = root.requestAnimationFrame(sync);
    }).observe(doc.body, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-guide-position', 'data-guide-destination', 'data-mounted'],
    });
  }
  function observeGuideEntries() {
    if (!root.IntersectionObserver || !root.location.pathname.startsWith('/platforms/')) return;
    const observer = new root.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio < 0.5) continue;
          observer.unobserve(entry.target);
          guideEntry(guideDestination(entry.target), 'impression');
        }
      },
      { threshold: 0.5 }
    );
    for (const link of root.document.querySelectorAll('.guide-actions a[href]'))
      if (guideDestination(link)) observer.observe(link);
  }
  function toolStatus(status) {
    const pathname = root.location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
    if (
      ['ready', 'fallback'].includes(status) &&
      ['', '/pricing', '/plans', '/platforms', '/models'].includes(pathname)
    )
      trackOnce('tool_status', status, { status });
  }
  function catalogAction(action, entity) {
    const pathname = root.location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
    if (!['/platforms', '/models'].includes(pathname)) return;
    track('catalog_action', {
      action,
      area: pathname === '/platforms' ? 'platform_directory' : 'model_directory',
      entity_type: entity.type,
      entity_slug: entity.slug,
      view:
        pathname === '/models'
          ? root.document.getElementById('modelDirectory')?.dataset.view || 'cards'
          : 'cards',
    });
  }
  function purchaseGuide(action) {
    if (['start', 'complete'].includes(action)) trackOnce('purchase_guide', action, { action });
  }
  function click(event) {
    const target = event.target?.closest?.('a,button');
    if (!target || event.defaultPrevented) return;
    if (event.button === 0 || (event.button === 1 && target.tagName === 'A')) {
      const key = toolEntryKey(target);
      if (key) toolEntry(key, 'click');
    }
    const pin = ['platform', 'plan', 'model', 'price'].find((kind) =>
      target.hasAttribute(`data-${kind}-pin`)
    );
    if (pin && event.type === 'click' && event.button === 0) {
      track('pin_toggle', {
        area: area(target),
        entity_type: pin === 'price' ? 'relation' : pin,
        entity_slug:
          pin === 'platform' ? target.dataset.platformId : target.getAttribute(`data-${pin}-pin`),
        action: target.getAttribute('aria-pressed') === 'true' ? 'unpin' : 'pin',
      });
      return;
    }
    if (event.button > 1 || target.tagName !== 'A') return;
    if (target.hasAttribute('data-model-common')) {
      track('model_compare', { action: 'common_plans', source: target.dataset.modelCommon });
      return;
    }
    if (target.matches('[data-plan-compare], .plan-tier-link')) {
      const source = target.hasAttribute('data-plan-compare')
        ? 'toolbar'
        : target.closest('#platformDetailOverlay')
          ? 'platform_detail'
          : 'platform_row';
      track('plan_compare', { action: 'click', source });
      return;
    }
    const destination = guideDestination(target);
    if (destination) {
      guideEntry(destination, 'click');
      return;
    }
    const url = new URL(target.href, root.location.href);
    const catalog = target.closest('#platformHubApp,#modelDirectory,#modelDetail,#modelCompare');
    if (catalog && url.origin === root.location.origin) {
      const scope = target.closest('[data-model-slug],[data-platform-id]');
      const path = url.pathname.replace(/\/$/, '');
      const action =
        path === '/plans'
          ? 'plans'
          : path === '/pricing'
            ? 'pricing'
            : /^\/platforms\/[^/]+$/.test(path)
              ? 'platform_guide'
              : '';
      if (action && scope) {
        catalogAction(action, {
          type: scope.dataset.modelSlug ? 'model' : 'platform',
          slug: scope.dataset.modelSlug || scope.dataset.platformId,
        });
        return;
      }
    }
    // 站内购买/官网入口统一使用短链；普通资料引用不计入。
    if (url.origin !== 'https://api.dreamfree.space' || !url.pathname.startsWith('/c/s/')) return;
    const scope = target.closest(
      '[data-platform-id],[data-plan-row],[data-plan-head],[data-plan-slug],[data-point-id],#platformDetailOverlay'
    );
    track('outbound_click', {
      area: area(target),
      action_code: url.pathname.slice('/c/s/'.length).split('/')[0],
      platform_slug:
        target.dataset.trackPlatform ||
        scope?.dataset.platformId ||
        scope?.querySelector('[data-platform-detail]')?.dataset.platformDetail ||
        scope?.querySelector('[data-platform-id]')?.dataset.platformId ||
        (root.location.pathname.startsWith('/platforms/')
          ? root.location.pathname.split('/')[2]
          : '') ||
        '',
      plan_slug:
        target.dataset.trackPlan ||
        target.closest('[data-plan-row]')?.dataset.planRow ||
        target.closest('[data-plan-head]')?.dataset.planHead ||
        target.closest('[data-plan-slug]')?.dataset.planSlug ||
        '',
      relation_slug:
        target.dataset.presetMember || target.closest('[data-point-id]')?.dataset.pointId || '',
    });
  }
  const keywords = new Map([
    ['智谱', 'zhipu'],
    ['通义千问', 'tongyi-qianwen'],
    ['豆包', 'doubao'],
    ['混元', 'hunyuan'],
    ['文心', 'wenxin'],
    ['阶跃', 'jieyue'],
  ]);
  // 校验完整输入后才允许截取，避免漏掉末尾的 @、路径或凭据特征。
  function searchPrefix(value) {
    const text = value.normalize('NFKC').replace(/ +/g, ' ').trim();
    if (
      value.length > 64 ||
      /[\r\n\t]/.test(value) ||
      !/^[\p{Script=Han}a-z0-9][\p{Script=Han}a-z0-9 ._+\-]*$/iu.test(text) ||
      !/[\p{Script=Han}a-z]/iu.test(text) ||
      /\.[a-z]{2,}(?:\b|$)|\bwww\./i.test(text) ||
      /(?:^|[ ._+-])(?:sk[-_]|rk[-_]|gh[pousr]_|github_pat_|glpat-|akia|asia[A-Z0-9]{12}|aiza|eyJ|xox[baprs]-|bearer|api[ _-]?key|password|secret|token[ _-]+[a-z0-9]{6})/i.test(
        text
      ) ||
      /密码|口令|密钥|令牌|验证码|手机号|身份证/.test(text) ||
      /[a-z0-9]{16}|[a-f0-9]{12}/i.test(text) ||
      text.replace(/\D/g, '').length >= 7
    )
      return '';
    return Array.from(text.toLowerCase()).slice(0, 15).join('').trimEnd();
  }
  // 完整匹配的公开对象只传标准标识。
  function searchEntity(value, area) {
    const key = root.CodingPlanUI?.searchKey;
    if (!key) return {};
    const term = key(value);
    const alias = keywords.get(term);
    if (alias) return { entity_type: 'keyword', entity_slug: alias };
    const catalog = root.CodingPlanToolPage?.loadedContext;
    if (!catalog) return {};
    const modelSearch = ['model_directory', 'model_picker', 'purchase_guide'].includes(area);
    for (const [type, rows] of [
      ['model', catalog.models],
      ['platform', catalog.platforms],
      ['plan', catalog.plans],
    ]) {
      const matches = rows.filter((row) => key(row.slug) === term || key(row.name) === term);
      if (matches.length === 1) return { entity_type: type, entity_slug: matches[0].slug };
      if (matches.length > 1) return {};
      // Claude 等既是系列又是平台名，搜模型时优先认系列。
      if (type === (modelSearch ? 'model' : 'plan')) {
        for (const model of catalog.models) {
          const series = model.slug.split('-')[0].replace(/\d+$/, '');
          if (series.length >= 2 && key(series) === term)
            return { entity_type: 'series', entity_slug: series };
        }
      }
    }
    return {};
  }
  const searches = [
    ['#modelSearch', 'model_directory', '#modelDirectory [data-model-slug]'],
    ['#modelCompareSearch', 'model_picker', '#modelCompare [data-add-model]'],
    ['[data-hub-search]', 'platform_directory', '#platformHubApp [data-platform-id], [data-model-choice]'],
    ['[data-plan-search]', 'plan_directory', '[data-plan-row], [data-model-choice]'],
    ['[data-price-search]', 'price_details', '.usage-data-card [data-point-id]'],
    [
      '[data-picker="modelSlugs"] [data-picker-search]',
      'model_picker',
      '[data-picker="modelSlugs"] [data-filter-option]',
    ],
    [
      '[data-picker="platformSlugs"] [data-picker-search]',
      'platform_picker',
      '[data-picker="platformSlugs"] [data-filter-option], [data-plan-option]',
    ],
    ['[data-model-search]', 'purchase_guide', '[data-model-name]'],
    ['[data-compare-search]', 'plan_compare', '.pc-choice'],
    ['[data-guide-quota-search]', 'guide_quota', '[data-guide-quota-row]'],
    ['[data-guide-model-search]', 'guide_models', '[data-guide-model-slug]'],
    ['#articlesSearch', 'articles', '[data-article-search] a'],
  ];
  let editing, blurTimer;
  // 单行搜索框会吞掉换行，粘贴时先检查剪贴板原文，只暂存判断结果。
  let blockedPaste;
  root.document?.addEventListener(
    'paste',
    (event) => {
      if (!searches.some(([selector]) => event.target.matches?.(selector))) return;
      if (!searchPrefix(event.clipboardData?.getData('text/plain') || '')) {
        blockedPaste = event.target;
        root.setTimeout(() => {
          blockedPaste = null;
        }, 0);
      }
    },
    true
  );
  // 只看当前搜索真正匹配的行，排除额外置顶。一次编辑只累计一次。
  function platformSearch(area, query, rows, scope) {
    if (!editing || editing.area !== area || editing.value !== query) return;
    const text = root.CodingPlanUI.searchKey(query);
    const hits = rows.map((row) =>
      row.planHit ? { kind: 'other' } : root.CodingPlanUI.platformMatch(row, text, scope)
    );
    const aliases = hits.filter((hit) => hit?.kind === 'alias');
    const kinds = new Set(hits.map((hit) => hit?.kind || 'other'));
    const props = { search_match: kinds.size > 1 ? 'mixed' : hits[0]?.kind || 'none' };
    if (aliases.length) {
      props.alias_effect = aliases.length === rows.length ? 'only' : 'additional';
      if (aliases.every((hit) => hit.alias === aliases[0].alias))
        props.platform_alias = aliases[0].alias;
      if (aliases.every((hit) => hit.slug === aliases[0].slug))
        props.alias_platform = aliases[0].slug;
    }
    editing.platformProps = props;
  }
  function finishSearch(action) {
    if (!editing) return;
    // 价格明细按帧渲染，快速回车可能先于下一帧。
    if (action === 'enter' && editing.area === 'price_details' && !editing.platformProps)
      editing.field.dispatchEvent(new Event('codingplan:flush-search'));
    const { area, time, outcome, platformProps, composing, value, blurred, blocked } = editing;
    editing = null;
    root.clearTimeout(blurTimer);
    let status = 'unfinished';
    if (!composing && action !== 'clear' && action !== 'escape') {
      if (action === 'enter' || action === 'result_click') status = 'confirmed';
      else if ((blurred ?? Date.now()) - time >= 1500) status = 'inferred';
    }
    const props = { area, action, status };
    if (status !== 'unfinished') {
      Object.assign(props, searchEntity(value, area), platformProps);
      if (props.alias_effect === 'only' && props.platform_alias) {
        props.entity_type = 'platform_alias';
        props.entity_slug = props.platform_alias;
      }
      if (!props.entity_slug && !blocked) {
        const prefix = searchPrefix(value);
        if (prefix) props.search_prefix = prefix;
      }
      if (outcome) addSearchOutcome(props, outcome);
    }
    track('search_intent', props);
  }
  function observeSearch(event) {
    const field = event.target;
    if (event.type === 'input' || event.type === 'compositionend') {
      const config = searches.find(([selector]) => field.matches?.(selector));
      if (!config) return;
      if (editing && editing.field !== field) finishSearch('blur');
      root.clearTimeout(blurTimer);
      if (!field.value.trim()) return finishSearch('clear');
      const outcome = editing?.value === field.value ? editing.outcome : null;
      editing = {
        field,
        value: field.value,
        area: config[1],
        result: config[2],
        time: Date.now(),
        composing: event.isComposing,
        blocked: blockedPaste === field || editing?.blocked,
        platformProps: editing?.value === field.value ? editing.platformProps : null,
        outcome,
      };
      return;
    }
    if (!editing) return;
    if (event.type === 'click' || event.type === 'auxclick') {
      if (event.button <= 1 && field.closest?.(editing.result)) finishSearch('result_click');
    } else if (field === editing.field) {
      if (event.type === 'compositionstart') editing.composing = true;
      // 点击结果时输入框先失焦，等 click 再决定是否为明确操作。
      if (event.type === 'focusout') {
        editing.blurred = Date.now();
        blurTimer = root.setTimeout(() => finishSearch('blur'), 250);
      }
      if (
        event.type === 'keydown' &&
        !event.isComposing &&
        event.keyCode !== 229 &&
        !editing.composing
      ) {
        if (event.key === 'Enter') finishSearch('enter');
        if (event.key === 'Escape') finishSearch('escape');
      }
    }
  }
  for (const type of [
    'input',
    'compositionstart',
    'compositionend',
    'keydown',
    'focusout',
    'click',
    'auxclick',
  ])
    root.document?.addEventListener(type, observeSearch, true);
  root.addEventListener?.('pagehide', () => finishSearch('pagehide'));

  function addSearchOutcome(properties, outcome) {
    properties.result_count = outcome.count;
    if (outcome.count === 0 && outcome.query?.trim() && outcome.searchMatches) {
      try {
        properties.search_zero_reason = outcome.searchMatches(outcome.query)
          ? 'filtered_out'
          : 'no_text_match';
      } catch {}
    }
  }
  const fields = [
    'platformSlugs',
    'modelSlugs',
    'modelMatch',
    'budgetCny',
    'monthlyTokenRange',
    'usageEntry',
    'billingMode',
    'harnessApiRequired',
    'mainlandRequired',
    'platformStatusMax',
    'excludedPlatformStatuses',
    'excludedPlanStatuses',
    'includeDiscontinued',
    'featuredOnly',
    'featuredMode',
    'series',
    'aa',
    'consumption',
    'imageInput',
    'onSale',
    'query',
  ];
  let previous, timer, pending;
  const changed = new Set();
  function results(state, count, options = {}) {
    const current = Object.fromEntries(
      fields.map((key) => [key, options[key] ?? state[key] ?? null])
    );
    const differences = fields.filter(
      (key) => JSON.stringify(current[key]) !== JSON.stringify(previous?.[key])
    );
    const first = !previous;
    previous = current;
    const outcome = {
      count,
      query: options.searchPaused ? '' : options.query,
      searchMatches: options.searchMatches,
    };
    if (
      editing &&
      outcome.query &&
      editing.value === outcome.query &&
      ['model_directory', 'platform_directory', 'plan_directory', 'price_details'].includes(
        editing.area
      )
    )
      editing.outcome = outcome;
    if (
      !first &&
      (!differences.length || ['init', 'catalog', 'display'].includes(options.source))
    ) {
      if (pending) pending = outcome;
      return;
    }
    differences.forEach((key) => {
      if (!first) changed.add(key);
    });
    root.clearTimeout(timer);
    pending = outcome;
    timer = root.setTimeout(() => {
      const budget = state.budgetCny?.max;
      const properties = {
        source: first
          ? root.location.search
            ? 'url'
            : 'initial'
          : options.source === 'guide'
            ? 'guide'
            : 'manual',
        changed_filters: [...changed].join(','),
        result_count: pending.count,
        result_type: options.resultType || 'plans',
        budget_band:
          budget == null
            ? 'unset'
            : budget <= 50
              ? '0-50'
              : budget <= 100
                ? '51-100'
                : budget <= 200
                  ? '101-200'
                  : budget <= 500
                    ? '201-500'
                    : '500+',
        model_slugs: changed.has('modelSlugs')
          ? (state.modelSlugs || []).slice(0, 5).join(',')
          : '',
        model_count: state.modelSlugs?.length || 0,
        usage_entry: state.usageEntry || 'all',
        has_search: !!pending.query,
      };
      if (properties.source === 'manual') addSearchOutcome(properties, pending);
      track('filter_results', properties);
      changed.clear();
      pending = null;
    }, 500);
  }
  root.CodingPlanAnalytics = {
    track,
    results,
    platformSearch,
    toolStatus,
    purchaseGuide,
    catalogAction,
    startupEvents: () => recorded.values(),
  };
  if (root.document?.querySelector('[data-static-fallback]')) toolStatus('fallback');
  observeGuideEntries();
  observeToolEntries();
  for (const type of ['click', 'auxclick'])
    root.document?.addEventListener(
      type,
      (event) => {
        try {
          click(event);
        } catch {}
      },
      true
    );
})(globalThis);
