(function (root) {
  'use strict';
  const names = new Set([
    'outbound_click',
    'filter_results',
    'pin_toggle',
    'image_export',
    'plan_compare',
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
      ['#purchaseGuideResults', 'recommendations'],
      ['.usage-data-card', 'price_details'],
      ['.pc-board', 'plan_compare'],
      ['#plansPage', 'plan_directory'],
      ['.guide-actions', 'platform_guide'],
      ['#featuredPlatforms', 'featured_platforms'],
    ])
      if (element.closest(selector)) return name;
    return 'page';
  }
  function click(event) {
    const target = event.target?.closest?.('a,button');
    if (!target || event.defaultPrevented) return;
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
    const url = new URL(target.href, root.location.href);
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
    if (
      !first &&
      (!differences.length || ['init', 'catalog', 'display'].includes(options.source))
    ) {
      if (pending) pending.count = count;
      return;
    }
    differences.forEach((key) => {
      if (!first) changed.add(key);
    });
    root.clearTimeout(timer);
    pending = { count };
    timer = root.setTimeout(() => {
      const budget = state.budgetCny?.max;
      track('filter_results', {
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
        has_search: !!options.query,
      });
      changed.clear();
      pending = null;
    }, 500);
  }
  root.CodingPlanAnalytics = { track, results };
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
